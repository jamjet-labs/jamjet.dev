import { computeReceiptHash } from '../../gate/receipt';

// Keep the issued hash fixed, including when testing a change to the copy.
export function checker(root: HTMLElement) {
  const json = root.querySelector<HTMLElement>('[data-json]')!;
  const result = root.querySelector<HTMLElement>('[data-result]')!;
  const message = root.querySelector<HTMLElement>('[data-message]')!;
  const calculated = root.querySelector<HTMLElement>('[data-calculated]')!;
  const change = root.querySelector<HTMLElement>('[data-change]')!;
  const verify = root.querySelector<HTMLButtonElement>('[data-check]')!;
  const original = JSON.parse(json.textContent!);
  let edited = false;
  let revision = 0;
  function render() {
    revision++;
    const status = original.execution.status;
    const execution = { ...original.execution, status: edited ? (status === 'success' ? 'blocked' : 'success') : status };
    json.textContent = JSON.stringify({ ...original, execution }, null, 2);
    result.textContent = execution.status;
    change.textContent = edited ? 'Restore result' : 'Change result';
    root.dataset.state = edited ? 'edited' : 'ready';
    message.textContent = edited ? 'Result changed. Check again.' : '';
    calculated.textContent = '';
  }
  root.querySelector('[data-edit]')!.addEventListener('click', () => {
    edited = !edited;
    render();
  });
  verify.addEventListener('click', async () => {
    const current = ++revision;
    try {
      const hash = await computeReceiptHash(JSON.parse(json.textContent!));
      if (current !== revision) return;
      const matches = hash === original.receipt_hash;
      root.dataset.state = matches ? 'match' : 'mismatch';
      message.textContent = matches ? 'Hashes match.' : 'Hash mismatch. The result changed.';
      calculated.textContent = hash;
    } catch {
      if (current !== revision) return;
      message.textContent = 'SHA-256 is unavailable. Try HTTPS or localhost with Web Crypto enabled.';
    }
    message.scrollIntoView({ block: 'nearest' });
  });
  return () => {
    edited = false;
    root.querySelector('details')!.open = false;
    render();
  };
}
