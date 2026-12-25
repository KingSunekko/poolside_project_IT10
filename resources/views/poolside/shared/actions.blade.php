@if ($page === 'dashboard')
    <button onclick="edit('spend')">↗　Spend</button>
    <button class="primary" onclick="edit('deposit')">＋　Contribute</button>
@elseif ($page === 'borrowing')
    <button class="primary" onclick="edit('borrow')">＋ Request loan</button>
@endif
