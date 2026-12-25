<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

class GroupMembership
{
    public const CATEGORIES = ['Family', 'Friends', 'School', 'Work', 'Travel', 'Emergency Fund', 'Organization', 'Other'];

    private function settings(array $data): array
    {
        if (is_string($data['name'] ?? null)) {
            $data['name'] = trim($data['name']);
        }
        $fields = validator($data, [
            'name' => 'required|string|max:80',
            'description' => 'nullable|string|max:500',
            'category' => 'sometimes|in:'.implode(',', self::CATEGORIES),
            'privacy' => 'sometimes|in:Private,Invite Only',
            'goal' => 'nullable|integer|min:1|max:1000000000',
            'member_limit' => 'nullable|integer|min:2|max:10000',
            'picture' => 'nullable|image|mimes:jpeg,png,webp|max:1024|dimensions:max_width=3000,max_height=3000',
        ])->validate();
        foreach (['goal', 'member_limit'] as $field) {
            if (($fields[$field] ?? null) === '') {
                $fields[$field] = null;
            }
        }
        if (($fields['picture'] ?? null) instanceof UploadedFile) {
            $file = $fields['picture'];
            $fields['picture'] = 'data:'.$file->getMimeType().';base64,'.base64_encode($file->get());
        }
        if (($fields['privacy'] ?? null) === 'Invite Only') {
            $fields['code'] = $fields['code_expires_at'] = null;
        }

        return $fields;
    }

    public function create(int $actorId, array $data): int
    {
        $fields = $this->settings($data);

        return DB::transaction(function () use ($actorId, $fields): int {
            GroupAccess::check(DB::table('users')->where('id', $actorId)->where('active', true)->lockForUpdate()->first() !== null, 'Active account required.');
            $id = DB::table('pool_groups')->insertGetId($fields + ['owner' => $actorId, 'created_at' => now()]);
            DB::table('pool_members')->insert(['group_id' => $id, 'user_id' => $actorId, 'joined_at' => now()]);
            GroupAccess::event($id, $actorId, 'created', 'Created group');

            return $id;
        });
    }

    public function edit(int $actorId, int $groupId, array $data): void
    {
        $fields = $this->settings($data);
        DB::transaction(function () use ($actorId, $groupId, $fields): void {
            GroupAccess::lock($groupId);
            GroupAccess::check(GroupAccess::owner($groupId, $actorId), 'Owner access required.');
            GroupAccess::check(! isset($fields['member_limit']) || $fields['member_limit'] >= GroupAccess::members($groupId)->count(), 'The limit must include all current members.');
            DB::table('pool_groups')->where('id', $groupId)->update($fields);
            GroupAccess::event($groupId, $actorId, 'edited', 'Updated group settings');
        });
    }

    public function change(int $actorId, int $groupId, string $action, ?int $targetId = null): void
    {
        DB::transaction(function () use ($actorId, $groupId, $action, $targetId): void {
            $group = GroupAccess::lock($groupId, $action === 'restore');
            if ($action === 'leave') {
                $targetId = $actorId;
            } else {
                GroupAccess::check(GroupAccess::owner($groupId, $actorId), 'Owner access required.');
            }
            $groups = DB::table('pool_groups')->where('id', $groupId);
            if (in_array($action, ['archive', 'restore'], true)) {
                $archive = $action === 'archive';
                if ($archive) {
                    foreach (GroupAccess::members($groupId)->pluck('user_id') as $memberId) {
                        $this->ensureSettled($groupId, $memberId);
                    }
                }
                $groups->update(['archived_at' => $archive ? now() : null]);
                if ($archive) {
                    DB::table('pool_invitations')->where(['group_id' => $groupId, 'status' => 'pending'])->update(['status' => 'cancelled', 'updated_at' => now()]);
                }
                GroupAccess::event($groupId, $actorId, $action, $archive ? 'Archived group' : 'Restored group');

                return;
            }
            GroupAccess::check($targetId !== $group->owner, 'Transfer ownership to another member first.');
            $member = GroupAccess::members($groupId)->where('user_id', $targetId);
            $target = DB::table('users')->where('id', $targetId)->lockForUpdate()->first();
            $canRevoke = in_array($action, ['remove', 'demote'], true);
            GroupAccess::check($target && $member->exists() && ($target->active || $canRevoke), 'Choose an active member.');
            $name = $target->name;
            switch ($action) {
                case 'transfer':
                    $groups->update(['owner' => $targetId]);
                    GroupAccess::members($groupId)->whereIn('user_id', [$actorId, $targetId])->update(['treasurer' => false]);
                    $note = "Transferred ownership to $name";
                    break;
                case 'promote':
                case 'demote':
                    $member->update(['treasurer' => $action === 'promote']);
                    $note = $action === 'promote' ? "Made $name a Treasurer" : "Made $name a Member";
                    break;
                case 'remove':
                case 'leave':
                    $this->ensureSettled($groupId, $targetId);
                    $member->update(['left_at' => now(), 'treasurer' => false]);
                    $note = $action === 'leave' ? 'Left group' : "Removed $name";
                    break;
                default:
                    abort(403);
            }
            GroupAccess::event($groupId, $actorId, $action, $note);
        });
    }

    private function ensureSettled(int $groupId, int $userId): void
    {
        $loans = DB::table('pool_loans')->where('group_id', $groupId);
        foreach (['borrower' => 'outstanding debt', 'lender' => 'money lent'] as $column => $reason) {
            $related = (clone $loans)->where($column, $userId);
            GroupAccess::check(! (clone $related)->where('status', 'Pending')->exists(), 'Resolve pending requests first.');
            GroupAccess::check(! $related->where('status', 'Active')->exists(), "Settle $reason first.");
        }
        GroupAccess::check((int) DB::table('pool_entries')->where(['group_id' => $groupId, 'user_id' => $userId])->sum('amount') === 0,'Settle savings first.');
    }
}
