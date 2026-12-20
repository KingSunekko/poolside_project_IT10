@php
    $pending = $loan->status === 'Pending';
    $fees = $loan->debt ? $loan->debt + $loan->paid - $loan->principal : 0;
@endphp
<hr>
<div class="row">
    <b>@include('poolside.shared.person', ['person' => $loan->u])</b>
    <span @class(['badge', 'gold' => $pending || $fees])>{{ $fees ? 'Overdue' : $loan->status }}</span>
</div>
<h2 style="margin-top:15px">{{ $money($loan->debt ?: $loan->principal) }} · {{ $loan->note }}</h2>
<p><small>
    Lender · {{ $users[$loan->l] }}<br>Due {{ $formatDate($loan->due) }}
    @if ($loan->own) · Own funds {{ $money($loan->own) }} @endif
    @if ($loan->debt)
        <br>Principal {{ $money($loan->principal) }} · Fees {{ $money($fees) }} · Paid {{ $money($loan->paid) }}
    @endif
</small></p>
<div class="flex">
    @if ($pending && $loan->l === $uid)
        <button class="primary" onclick="save('approve', {id: {{ $loan->id }}})">Approve</button>
        <button onclick="save('decline', {id: {{ $loan->id }}})">Decline</button>
    @elseif ($pending && $loan->u === $uid)
        <button onclick="save('cancel', {id: {{ $loan->id }}})">Cancel request</button>
    @elseif ($loan->debt && $loan->u === $uid)
        <button class="primary" onclick="edit('repay', {{ $loan->id }}, {{ $loan->debt }})">Repay</button>
    @endif
</div>
