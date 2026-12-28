const header = document.getElementById('header-content');
const button = document.getElementById('hamburger-icon');

function setMenu(open) {
    if (open) header.classList.add('menu-used');
    button.setAttribute('aria-expanded', String(open));
}

button.addEventListener('click', () => setMenu(button.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', event => {
    if (!button.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        button.focus();
    }
});
window.addEventListener('scroll', () => {
    if (window.scrollY > 100) header.classList.add('compact');
    if (window.scrollY < 80) header.classList.remove('compact');
    setMenu(false);
}, { passive: true });

// Only hide the inline navigation once the menu controls are ready.
header.classList.add('menu-ready');
