import { assess, examples, policies } from './billing-triage.mjs';

const demo = document.querySelector('[data-billing-demo]');
const select = demo.querySelector('select');
const evidence = demo.querySelector('[data-case-facts]');
const result = demo.querySelector('[data-triage-result]');
const labels = { review: 'Human review', 'await-data': 'Needs evidence', escalate: 'Escalate' };

select.replaceChildren();
for (const [index, example] of examples.entries()) {
  select.add(new Option(example.label, index));
}

function selectedFacts() {
  return examples[Number(select.value)].facts;
}

function showFacts() {
  evidence.textContent = JSON.stringify(selectedFacts(), null, 2);
  result.hidden = true;
  demo.querySelector('[data-announcement]').textContent = '';
}

select.addEventListener('change', showFacts);
demo.querySelector('form').addEventListener('submit', (event) => {
  event.preventDefault();
  const decision = assess(selectedFacts());
  result.dataset.state = decision.state;
  result.querySelector('[data-outcome]').textContent = labels[decision.state];
  result.querySelector('[data-explanation]').textContent = decision.explanation;
  result.querySelector('[data-policy]').textContent = decision.rule
    ? `${decision.rule} · ${policies[decision.rule]}`
    : 'Policy citation withheld. The sample lacks a single applicable rule.';
  result.querySelector('[data-missing]').textContent = decision.missing.length
    ? decision.missing.join(', ')
    : 'None for triage';
  result.querySelector('[data-next]').textContent = decision.next;
  result.hidden = false;
  demo.querySelector('[data-announcement]').textContent = `Triage complete. ${labels[decision.state]}. ${decision.explanation}`;
});

showFacts();
