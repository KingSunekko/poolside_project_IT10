<?php

namespace App\Services;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class GroupInvitations
{
    private function eligible(object $group, int $userId): void
    {
        GroupAccess::check(DB::table('users')->where('id', $userId)->where('active', true)->lockForUpdate()->first() !== null, 'Active account required.');
        $members = GroupAccess::members($group->id);
        GroupAccess::check(! (clone $members)->where('user_id', $userId)->exists(), 'Already a member.');
        GroupAccess::check(! $group->member_limit || $members->count() < $group->member_limit, 'This group is full.');
    }

    public function send(int $actorId, int $groupId, int $recipientId, ?string $message = null): void
    {
        DB::transaction(function () use ($actorId, $groupId, $recipientId, $message): void {
            $group = GroupAccess::lock($groupId);
            GroupAccess::check(GroupAccess::manager($groupId, $actorId), 'Manager access required.');
            validator(['message' => $message], ['message' => 'nullable|string|max:500'])->validate();
            $this->eligible($group, $recipientId);
            $key = ['group_id' => $groupId, 'recipient_id' => $recipientId, 'status' => 'pending'];
            GroupAccess::check(! DB::table('pool_invitations')->where($key)->where('expires_at', '>', now())->exists(), 'Invitation already pending.');
            DB::table('pool_invitations')->insert($key + ['message' => $message, 'sender_id' => $actorId, 'expires_at' => now()->addDays(7), 'created_at' => now(), 'updated_at' => now()]);
            GroupAccess::event($groupId, $actorId, 'invited', 'Sent an invitation');
        });
    }

    public function respond(int $actorId, int $id, string $action): void
    {
        DB::transaction(function () use ($actorId, $id, $action): void {
            $groupId = DB::table('pool_invitations')->where('id', $id)->value('group_id');
            GroupAccess::check($groupId !== null, 'Invitation unavailable.');
            $group = GroupAccess::lock($groupId);
            $invite = DB::table('pool_invitations')->where('id', $id)->where('status', 'pending')->where('expires_at', '>', now())->lockForUpdate()->first();
            GroupAccess::check($invite && DB::table('users')->where(['id' => $actorId, 'active' => true])->exists(), 'Invitation unavailable.');
            GroupAccess::check($action === 'cancel' ? GroupAccess::manager($groupId, $actorId) : $invite->recipient_id === $actorId, 'Invitation unavailable.');
            $status = match ($action) {
                'accept' => 'accepted','decline' => 'declined','cancel' => 'cancelled',default => abort(403)
            };
            DB::table('pool_invitations')->where('id', $id)->update(['status' => $status, 'updated_at' => now()]);
            if ($action === 'accept') {
                $this->eligible($group, $actorId);
                $this->enroll($groupId, $actorId);
            }
            GroupAccess::event($groupId, $actorId, $status, ucfirst($status).' an invitation');
        });
    }

    private function enroll(int $groupId, int $actorId): void
    {
        DB::table('pool_members')->updateOrInsert(['group_id' => $groupId, 'user_id' => $actorId], ['treasurer' => false, 'left_at' => null, 'joined_at' => now()]);
        DB::table('pool_invitations')->where(['group_id' => $groupId, 'recipient_id' => $actorId, 'status' => 'pending'])->where('expires_at', '>', now())->update(['status' => 'accepted', 'updated_at' => now()]);
    }

    public function configure(int $actorId, int $groupId, string $action, ?string $date = null): void
    {
        DB::transaction(function () use ($actorId, $groupId, $action, $date): void {
            $group = GroupAccess::lock($groupId);
            GroupAccess::check(GroupAccess::owner($groupId, $actorId) && $group->privacy === 'Private', 'Only private group owners can manage codes.');
            $code = match ($action) {
                'generate' => strtoupper(Str::random(12)),
                'disable' => null,
                'expiry' => $group->code,
                default => abort(403),
            };
            $expires = null;
            if ($action === 'expiry') {
                GroupAccess::check($code !== null, 'Generate a code first.');
                if ($date) {
                    validator(['date' => $date], ['date' => 'date_format:Y-m-d|after_or_equal:'.today('Asia/Manila')->toDateString()])->validate();
                    $expires = Carbon::parse($date, 'Asia/Manila')->endOfDay()->timezone(config('app.timezone'));
                }
            }
            DB::table('pool_groups')->where('id', $groupId)->update(['code' => $code, 'code_expires_at' => $expires]);
            GroupAccess::event($groupId, $actorId, 'code', 'Updated invitation code settings');
        });
    }

    public function byCode(int $actorId, string $code, bool $join = false, ?int $expected = null): array
    {
        return DB::transaction(function () use ($actorId, $code, $join, $expected): array {
            $group = DB::table('pool_groups')->where('code', strtoupper(trim($code)))->whereNull('archived_at')->where('privacy', 'Private')->lockForUpdate()->first();
            GroupAccess::check($group && (! $group->code_expires_at || Carbon::parse($group->code_expires_at)->isFuture()), 'Code unavailable or expired.');
            $this->eligible($group, $actorId);
            if ($join) {
                GroupAccess::check($expected === $group->id, 'Preview the group again.');
                $this->enroll($group->id,$actorId);
                GroupAccess::event($group->id,$actorId,'joined','Joined by invitation code');
            }

            return ['id' => $group->id, 'name' => $group->name, 'description' => $group->description, 'category' => $group->category];
        });
    }
}
