<section>
<div class="scroll">
    <table>
        <thead><tr><th>Date</th><th>Actor</th><th>Action</th><th>Group</th><th>Record</th></tr></thead>
        <tbody>
            @forelse (($group['log'] ?? []) as [$day, $actor, $note])
                <tr>
                    <td>{{ $formatDate($day) }}</td>
                    <td>{{ $users[$actor] }}</td>
                    <td>{{ $note }}</td>
                    <td>{{ $group['name'] }}</td>
                    <td>{{ $loop->remaining + 1 }}</td>
                </tr>
            @empty
                <tr><td colspan="5">No records yet.</td></tr>
            @endforelse
        </tbody>
    </table>
</div>
    <p><small>Transactions are listed in History.</small></p>
</section>
