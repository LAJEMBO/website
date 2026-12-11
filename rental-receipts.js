(() => {
  'use strict';
  const auth = window.LajemboAuth;
  const status = document.getElementById('receiptStatus');
  const list = document.getElementById('rentalReceiptList');
  const amounts = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 });
  const dates = new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeZone: 'Africa/Lagos' });
  const labels = new Map([
    [1, 'Annual rent'],
    [2, 'LAJEMBO success fee'],
    [3, 'Refundable caution deposit'],
    [4, 'Legal and documentation fees'],
    [5, 'Service charge'],
    [6, 'Other approved charges'],
  ]);

  let ownerId;
  let request = 0;
  let authChanged = false;

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  }

  function showLogin() {
    status.textContent = 'Log in to view your rental receipts. ';
    const link = element('a', 'Log in');
    link.href = 'login.html?return=rental-receipts.html';
    status.append(link);
  }

  function receiptCard(receipt) {
    const card = element('article');
    card.className = 'info-card';
    card.append(
      element('h2', receipt.property_code),
      element('p', [receipt.area, receipt.city].filter(Boolean).join(', ')),
      element('p', 'Receipt ' + receipt.receipt_number + ' · ' + dates.format(new Date(receipt.issued_at))),
    );
    if (receipt.ledger_status === 'reversed') {
      card.append(element('p', 'The original payment entry was reversed.'));
    }
    const details = element('dl');
    if (receipt.line_items) {
      for (const item of receipt.line_items) {
        details.append(element('dt', labels.get(item.code)), element('dd', amounts.format(item.amount)));
      }
    } else {
      card.append(element('p', 'The itemized breakdown is unavailable for this receipt.'));
    }
    details.append(element('dt', 'Receipt total'), element('dd', amounts.format(receipt.amount)));
    card.append(details);
    return card;
  }

  async function load(session) {
    const attempt = ++request;
    ownerId = session?.user?.id;
    list.replaceChildren();
    if (!ownerId) {
      showLogin();
      return;
    }
    status.textContent = 'Loading your receipts…';
    try {
      const { data, error } = await auth.client.rpc('get_my_rental_receipts');
      if (attempt !== request) return;
      if (error || !Array.isArray(data)) throw new Error('Receipt request failed');
      list.replaceChildren(...data.map(receiptCard));
      status.textContent = data.length ? '' : 'You have no rental receipts yet.';
    } catch {
      if (attempt !== request) return;
      status.textContent = 'Your receipts are temporarily unavailable. ';
      const retry = element('button', 'Try again');
      retry.type = 'button';
      retry.onclick = () => load(session);
      status.append(retry);
    }
  }

  if (!auth?.client) {
    status.textContent = 'Your receipts are temporarily unavailable.';
    return;
  }
  auth.client.auth.onAuthStateChange((event, session) => {
    if (event === 'INITIAL_SESSION' || session?.user?.id === ownerId && event !== 'SIGNED_OUT') return;
    authChanged = true;
    const change = ++request;
    ownerId = undefined;
    list.replaceChildren();
    if (!session) {
      showLogin();
      return;
    }
    // Wait for the authentication callback to release the session lock.
    status.textContent = 'Loading your receipts…';
    setTimeout(() => { if (change === request) void load(session); }, 0);
  });
  auth.ready.then(session => { if (!authChanged) void load(session); }).catch(() => {
    if (!authChanged) showLogin();
  });
})();
