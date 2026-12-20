<section>
    <div class="row">
        <h2>Transactions</h2>
        @if ($page === 'dashboard')
            <button class="link" onclick="location.assign('/poolside/history')">View all →</button>
        @endif
    </div>
<div class="scroll">
    <table>
        <thead><tr><th>Description</th><th>Member</th><th>Date</th><th>Type</th><th>Cash change</th></tr></thead>
        <tbody>
            @forelse ($rows as $entry)
                <tr>
                    <td>{{ $entry['note'] }}</td>
                    <td>{{ $users[$entry['u']] }}</td>
                    <td>{{ $formatDate($entry['d']) }}</td>
                    <td><span @class(['badge', 'gold' => $entry['n'] < 0])>{{ $entry['type'] }}</span></td>
                    <td><b>{{ $entry['n'] < 0 ? '−' : '+' }}{{ $money(abs($entry['n'])) }}</b></td>
                </tr>
            @empty
                <tr><td colspan="5">No records yet.</td></tr>
            @endforelse
        </tbody>
    </table>
</div>
</section>
