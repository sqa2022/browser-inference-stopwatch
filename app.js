import { runTrial } from './probe.js';

const button = document.querySelector('#run');
const status = document.querySelector('#status');
const table = document.querySelector('table');
const body = table.tBodies[0];

button.addEventListener('click', async () => {
  button.disabled = true;
  body.replaceChildren();
  table.hidden = true;
  try {
    for (const [name, yieldEvery] of [['Await each prediction', 0], ['Yield every 8 predictions', 8]]) {
      status.textContent = `Running: ${name}…`;
      const r = await runTrial({ yieldEvery });
      const row = body.insertRow();
      const header = document.createElement('th');
      header.scope = 'row';
      header.textContent = name;
      row.append(header);
      for (const value of [r.stopDeliveryMs.toFixed(1), r.predictionsAfterStopSent, r.predictions, r.recoveredLabel]) {
        row.insertCell().textContent = value;
      }
      table.hidden = false;
    }
    status.textContent = 'Comparison complete.';
  } catch (error) {
    status.textContent = `Could not finish the comparison: ${error.message}`;
  } finally {
    button.disabled = false;
  }
});
