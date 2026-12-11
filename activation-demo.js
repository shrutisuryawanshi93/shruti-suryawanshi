const demo = document.querySelector('[data-demo]');
const screens = [...demo.querySelectorAll('[data-screen]')];
const steps = [...demo.querySelectorAll('.demo-progress li')];
const failure = demo.querySelector('[data-failure]');
const statusBox = demo.querySelector('[data-demo-state]');
const statusText = demo.querySelector('[data-status]');
const announcement = demo.querySelector('[data-announcement]');
let currentScreen = 0;

function showScreen(index) {
  currentScreen = index;
  screens.forEach((screen, position) => {
    const isCurrent = position === index;
    screen.hidden = !isCurrent;
    if (isCurrent) {
      steps[position].setAttribute('aria-current', 'step');
    } else {
      steps[position].removeAttribute('aria-current');
    }
  });
  announcement.textContent = '';
  screens[index].querySelector('h3').focus();
}

function resetVerification() {
  failure.checked = false;
  delete statusBox.dataset.outcome;
  statusText.textContent = 'Ready to check the sample event.';
}

function verifyEvent() {
  const message = failure.checked
    ? 'Delivery failed. The order still exists. Clear the failure setting and check again.'
    : 'Event verified. The sample order is complete in sandbox.';
  statusBox.dataset.outcome = failure.checked ? 'failure' : 'success';
  statusText.textContent = message;
  announcement.textContent = message;
}

const actions = {
  access: () => showScreen(1),
  order: () => {
    resetVerification();
    showScreen(2);
  },
  back: () => showScreen(currentScreen - 1),
  verify: verifyEvent,
  reset: () => {
    resetVerification();
    showScreen(0);
  },
};

demo.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (button) {
    actions[button.dataset.action]();
  }
});
