<dialog id="modal">
    @foreach (['deposit' => 'Contribute', 'spend' => 'Spend savings', 'borrow' => 'Request loan', 'create' => 'Create group', 'add' => 'Add member', 'friend' => 'Add friend', 'repay' => 'Repay loan'] as $action => $title)
        <form id="{{ $action }}" hidden>
            <div class="row"><h2>{{ $title }}</h2><button type="button" aria-label="Close" onclick="this.closest('dialog').close()">×</button></div>
            @if (in_array($action, ['deposit', 'spend', 'borrow', 'repay']))
                <label>Amount (₱)<input name="amount" type="number" required min="1" max="100000000" step="1"></label>
            @endif
            @if ($action === 'create')
                <label>Group name<input name="name" required maxlength="45"></label>
            @elseif (in_array($action, ['friend', 'add']))
                <label>Registered email<input name="email" type="email" required></label>
            @elseif ($action === 'repay')
                <input type="hidden" name="id">
                <p class="outstanding"></p>
            @elseif (in_array($action, ['spend', 'borrow']))
                <label>Purpose<input name="note" required maxlength="45"></label>
                <p data-balance="{{ $balances[$uid] ?? 0 }}">Available savings · {{ $money($balances[$uid] ?? 0) }}</p>
                <fieldset style="border:0;padding:0;margin:0">
                    <p>Request <b></b> from another member. Nothing is spent until approval.</p>
                    <label>Lender
                        <select required name="lender">
                            @foreach ($members as $id)
                                @if ($id !== $uid)
                                    <option value="{{ $id }}">{{ $users[$id] }} · {{ $money($balances[$id] ?? 0) }}</option>
                                @endif
                            @endforeach
                        </select>
                    </label>
                    <label>Due date<input type="date" name="due" required min="{{ $today->copy()->addDay()->toDateString() }}" value="{{ $today->copy()->addDays(14)->toDateString() }}"></label>
                    <small>Late fee · ₱500 per overdue day. {{ $members->count() < 2 ? 'Add another group member first.' : '' }}</small>
                </fieldset>
            @endif
            <p role="alert"></p>
            <button type="submit" class="primary">{{ $title }}</button>
        </form>
    @endforeach
</dialog>
