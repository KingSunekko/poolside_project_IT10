@if ($page === 'dashboard')
    <button onclick="edit('spend')">↗　Spend</button>
    <button class="primary" onclick="edit('deposit')">＋　Contribute</button>
@elseif ($page === 'borrowing')
    <button class="primary" onclick="edit('borrow')">＋ Request loan</button>
@elseif ($page === 'friends')
    <button class="primary" onclick="edit('friend')">＋ Add friend</button>
@elseif (in_array($page, ['groups', 'users']))
    @if ($group['owner'] === $uid)
        <button @class(['primary' => $page === 'users']) onclick="edit('add')">Add member</button>
    @endif
    @if ($page === 'groups')
        <button class="primary" onclick="edit('create')">＋ Create group</button>
    @endif
@endif
