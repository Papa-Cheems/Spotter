
document.addEventListener("click", function (event) {
    const link = event.target.closest("a");

    if (!link) return;

    const url = new URL(link.href, window.location.origin);

    // only animate links that navigate within this website
    if (url.origin !== window.location.origin) return;
    if (url.pathname === window.location.pathname) return;
    if (link.target === "_blank") return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    // respect reduced-motion preferences
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
    }

    event.preventDefault();

    document.body.classList.add("page-exit");

    // navigate after the exit animation
    window.setTimeout(function () {
        window.location.href = url.href;
    }, 180);
});
