
const rooms = [
    "GV 302",
    "GV 303",
    "GV 304",
    "GV 305",
    "GV 306",
    "GV 307"
];

let predictions = [];
let availableDates = [];
let selectedDate = null;

const startDateInput = document.getElementById("startDate");
const forecastDaysInput = document.getElementById("forecastDays");
const startHourInput = document.getElementById("startHour");
const endHourInput = document.getElementById("endHour");
const generateButton = document.getElementById("generateButton");
const dateTabs = document.getElementById("dateTabs");
const roomGrid = document.getElementById("roomGrid");
const selectedDateLabel = document.getElementById("selectedDateLabel");
const resultMessage = document.getElementById("resultMessage");

// gets today's date in local time
function getToday() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

// converts an hour number into a readable time
function formatHour(hour) {
    const suffix = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;

    return `${displayHour} ${suffix}`;
}

// formats a date for display
function formatDate(dateString) {
    return new Date(`${dateString}T00:00:00`).toLocaleDateString(
        "en-US",
        {
            weekday: "long",
            month: "long",
            day: "numeric"
        }
    );
}

// gets the date after adding a number of days
function addDays(dateString, offset) {
    const [year, month, day] = dateString.split("-").map(Number);
    const date = new Date(year, month - 1, day + offset);

    const newYear = date.getFullYear();
    const newMonth = String(date.getMonth() + 1).padStart(2, "0");
    const newDay = String(date.getDate()).padStart(2, "0");

    return `${newYear}-${newMonth}-${newDay}`;
}

// creates a sample class schedule for the demo
function createSyntheticSchedule(startDate, days) {
    const schedule = [];

    for (let offset = 0; offset < days; offset++) {
        const currentDate = addDays(startDate, offset);
        const dateObject = new Date(`${currentDate}T00:00:00`);
        const weekday = dateObject.getDay();

        // skips saturday and sunday
        if (weekday === 0 || weekday === 6) {
            continue;
        }

        rooms.forEach((room, roomIndex) => {
            // creates a different schedule for each room and weekday
            const morningStart = 7 + ((roomIndex + weekday) % 4);
            const morningDuration = 2 + ((roomIndex + weekday) % 2);

            const afternoonStart = 13 + ((roomIndex * 2 + weekday) % 3);
            const afternoonDuration = 1 + ((roomIndex + weekday) % 2);

            // adds the morning class hours
            for (let hour = morningStart; hour < morningStart + morningDuration; hour++) {
                schedule.push({
                    date: currentDate,
                    room: room,
                    hour: hour,
                    class_hour: hour - morningStart + 1
                });
            }

            // adds the afternoon class hours
            for (let hour = afternoonStart; hour < afternoonStart + afternoonDuration; hour++) {
                schedule.push({
                    date: currentDate,
                    room: room,
                    hour: hour,
                    class_hour: hour - afternoonStart + 1
                });
            }
        });
    }

    return schedule;
}

// fills the hourly dropdowns
function setupHours() {
    for (let hour = 7; hour <= 18; hour++) {
        const startOption = document.createElement("option");
        startOption.value = hour;
        startOption.textContent = formatHour(hour);
        startHourInput.appendChild(startOption);

        const endOption = document.createElement("option");
        endOption.value = hour;
        endOption.textContent = formatHour(hour);
        endHourInput.appendChild(endOption);
    }

    startHourInput.value = "7";
    endHourInput.value = "18";
}

// gets predictions from the flask backend
async function generateForecast() {
    const startDate = startDateInput.value;
    const days = Number(forecastDaysInput.value);

    if (!startDate) {
        showMessage("Please select a starting date.", true);
        return;
    }

    if (Number(startHourInput.value) > Number(endHourInput.value)) {
        showMessage("The starting hour cannot be later than the ending hour.", true);
        return;
    }

    generateButton.disabled = true;
    generateButton.textContent = "Generating...";
    showMessage("Generating demo predictions...");

    try {
        // creates the synthetic schedule for the selected dates
        const schedule = createSyntheticSchedule(startDate, days);

        const response = await fetch("/api/predict/week", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                start_date: startDate,
                days: days,
                rooms: rooms,
                schedule: schedule,
                schedule_complete: true,
                exam_dates: []
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to generate predictions.");
        }

        predictions = data.predictions;
        availableDates = [...new Set(
            predictions.map(item => item.date)
        )];

        if (availableDates.length === 0) {
            throw new Error("No weekday predictions were returned.");
        }

        selectedDate = availableDates[0];

        renderDateTabs();
        renderRooms();

        showMessage(
            `${data.total_predictions} demo predictions generated using a synthetic schedule.`
        );

    } catch (error) {
        predictions = [];
        availableDates = [];
        selectedDate = null;

        renderDateTabs();

        roomGrid.innerHTML = `
            <div class="empty-state">${error.message}</div>
        `;

        showMessage(error.message, true);

    } finally {
        generateButton.disabled = false;
        generateButton.textContent = "Spot your room's availability!";
    }
}

// displays the available forecast dates
function renderDateTabs() {
    dateTabs.innerHTML = "";

    availableDates.forEach(date => {
        const button = document.createElement("button");
        const dateObject = new Date(`${date}T00:00:00`);

        button.className = "date-tab";

        if (date === selectedDate) {
            button.classList.add("active");
        }

        const dayName = dateObject.toLocaleDateString(
            "en-US",
            { weekday: "short" }
        );

        const dayNumber = dateObject.getDate();

        button.innerHTML = `
            <span>${dayName}</span>
            <strong>${dayNumber}</strong>
        `;

        button.addEventListener("click", () => {
            selectedDate = date;
            renderDateTabs();
            renderRooms();
        });

        dateTabs.appendChild(button);
    });

    // adds the room count immediately after the last date
    if (availableDates.length > 0) {
        const roomCount = document.createElement("span");

        roomCount.className = "room-count";
        roomCount.textContent = `${rooms.length} rooms available`;

        dateTabs.appendChild(roomCount);
    }
}

// chooses the availability color
function getAvailabilityClass(percentage) {
    if (percentage >= 70) {
        return "high";
    }

    if (percentage >= 30) {
        return "medium";
    }

    return "low";
}

// gets the availability label
function getAvailabilityLabel(percentage) {
    if (percentage >= 70) {
        return "Likely vacant";
    }

    if (percentage >= 30) {
        return "Uncertain";
    }

    return "Likely occupied";
}

// displays the room prediction cards
function renderRooms() {
    if (!selectedDate) {
        return;
    }

    const startHour = Number(startHourInput.value);
    const endHour = Number(endHourInput.value);

    const datePredictions = predictions.filter(item =>
        item.date === selectedDate &&
        item.hour >= startHour &&
        item.hour <= endHour
    );

    selectedDateLabel.textContent = formatDate(selectedDate);
    roomGrid.innerHTML = "";

    rooms.forEach(room => {
        const roomPredictions = datePredictions.filter(
            item => item.room === room
        );

        if (roomPredictions.length === 0) {
            return;
        }

        const averageVacancy = roomPredictions.reduce(
            (total, item) => total + item.vacancy_pct,
            0
        ) / roomPredictions.length;

        const roundedVacancy = averageVacancy.toFixed(1);
        const availabilityClass = getAvailabilityClass(averageVacancy);
        const availabilityLabel = getAvailabilityLabel(averageVacancy);

        const likelyFreeHours = roomPredictions.filter(
            item => item.vacancy_pct >= 70
        ).length;

        const card = document.createElement("article");
        card.className = "room-card";

        const hourChips = roomPredictions.map(item => {
            const hourClass = getAvailabilityClass(item.vacancy_pct);

            return `
                <span class="hour-chip ${hourClass}">
                    ${formatHour(item.hour)}
                </span>
            `;
        }).join("");

        card.innerHTML = `
            <div class="room-card-top">
                <div>
                    <h4>${room}</h4>
                    <p class="room-floor">Gusaling Villegas · 3rd floor</p>
                </div>

                <div>
                    <div class="availability-number">${roundedVacancy}%</div>
                    <p class="availability-caption">Estimated vacancy</p>
                    <p class="availability-status ${availabilityClass}">
                        ${availabilityLabel}
                    </p>
                </div>
            </div>

            <div class="progress-track">
                <div
                    class="progress-fill ${availabilityClass}"
                    style="width: ${roundedVacancy}%"
                ></div>
            </div>

            <div class="room-card-bottom">
                <span>${likelyFreeHours} likely-vacant hours</span>
                <span>${roomPredictions.length} hours checked</span>
            </div>

            <div class="hour-list">
                ${hourChips}
            </div>
        `;

        roomGrid.appendChild(card);
    });

    if (roomGrid.children.length === 0) {
        roomGrid.innerHTML = `
            <div class="empty-state">
                No predictions available for this date and time range.
            </div>
        `;
    }
}

// displays status messages
function showMessage(message, isError = false) {
    resultMessage.textContent = message;
    resultMessage.classList.toggle("error", isError);
}

// initializes the page
startDateInput.value = getToday();
setupHours();

generateButton.addEventListener("click", generateForecast);

startHourInput.addEventListener("change", renderRooms);
endHourInput.addEventListener("change", renderRooms);

// generates the first forecast when the page opens
generateForecast();
