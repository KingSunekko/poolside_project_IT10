@include('poolside.shared.cards')
@include('poolside.shared.chart')
<section>
    <h2>Member breakdown</h2>
<div class="scroll">
    <table>
        <thead><tr><th>Member</th><th>Contributed</th><th>Spent from savings</th><th>Available</th><th>Debt</th></tr></thead>
        <tbody>
            @forelse (($group['manager'] ?? false) ? $members : $members->intersect([$uid]) as $id)
                <tr>
                    <td>{{ $users[$id] }}</td>
                    <td>{{ $money(abs($entries->where('u', $id)->where('type', 'Deposit')->sum('n'))) }}</td>
                    <td>{{ $money(abs($entries->where('u', $id)->where('type', 'Expense')->sum('n'))) }}</td>
                    <td>{{ $money($balances[$id] ?? 0) }}</td>
                    <td>{{ $money($debts[$id] ?? 0) }}</td>
                </tr>
            @empty
                <tr><td colspan="5">No records yet.</td></tr>
            @endforelse
        </tbody>
    </table>
</div>
</section>
