<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class Friendships
{
    public const ACTIONS = [
        'send' => 'Sent a friend request to',
        'accept' => 'Accepted a friend request from',
        'decline' => 'Declined a friend request from',
        'cancel' => 'Cancelled a friend request to',
        'remove' => 'Removed a friend:',
    ];

    public function change(int $actor, int $other, string $action): void
    {
        DB::transaction(function () use ($actor, $other, $action): void {
            $pair = [$actor, $other];
            $accounts = DB::table('users')->whereIn('id', $pair)->orderBy('id')->lockForUpdate()->pluck('active', 'id');
            $links = DB::table('pool_friends')->whereIn('user_id', $pair)->whereIn('friend_id', $pair);
            $pending = DB::table('pool_friend_requests')->whereIn('sender_id', $pair)
                ->whereIn('recipient_id', $pair)->where('status', 'pending')->first();

            $allowed = $accounts->count() === 2 && $accounts[$actor] && match ($action) {
                'send' => $accounts[$other] && ! $pending && ! $links->exists(),
                'accept' => $accounts[$other] && $pending?->recipient_id === $actor,
                'decline' => $pending?->recipient_id === $actor,
                'cancel' => $pending?->sender_id === $actor,
                'remove' => $links->exists(),
                default => false,
            };
            if (! $allowed) {
                throw ValidationException::withMessages(['friend' => 'This friendship action is unavailable. Check your requests and try again.']);
            }

            if ($action === 'send') {
                DB::table('pool_friend_requests')->insert(['sender_id' => $actor, 'recipient_id' => $other, 'created_at' => now(), 'updated_at' => now()]);
            } elseif ($action === 'remove') {
                $links->delete();
            } else {
                $status = match ($action) {
                    'accept' => 'accepted',
                    'decline' => 'declined',
                    'cancel' => 'cancelled',
                };
                DB::table('pool_friend_requests')->where('id', $pending->id)->update(['status' => $status, 'updated_at' => now()]);
                if ($action === 'accept') {
                    DB::table('pool_friends')->insert([
                        ['user_id' => $actor, 'friend_id' => $other],
                        ['user_id' => $other, 'friend_id' => $actor],
                    ]);
                }
            }
            DB::table('pool_friend_events')->insert(['actor_id' => $actor, 'other_id' => $other, 'action' => $action, 'created_at' => now()]);
        });
    }
}
