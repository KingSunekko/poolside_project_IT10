<?php

namespace App\Services;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class GroupAccess
{
    public static function members(int $groupId): Builder
    {
        return DB::table('pool_members')->where('group_id', $groupId)->whereNull('left_at');
    }

    public static function member(int $groupId, int $userId): bool
    {
        return self::members($groupId)->join('users', 'users.id', '=', 'user_id')->where('user_id', $userId)->where('active', true)->exists();
    }

    public static function owner(int $groupId, int $userId): bool
    {
        return self::member($groupId, $userId) && DB::table('pool_groups')->where(['id' => $groupId, 'owner' => $userId])->exists();
    }

    public static function manager(int $groupId, int $userId): bool
    {
        return self::owner($groupId, $userId) || (self::member($groupId, $userId) && self::members($groupId)->where('user_id', $userId)->where('treasurer', true)->exists());
    }

    public static function check(bool $condition, string $message): void
    {
        if (! $condition) {
            throw ValidationException::withMessages(['groups' => $message]);
        }
    }

    public static function lock(int $groupId, bool $restore = false): object
    {
        $group = DB::table('pool_groups')->where('id', $groupId)->lockForUpdate()->first();
        self::check($group && (bool) $group->archived_at === $restore, 'This group is unavailable.');

        return $group;
    }

    public static function event(int $groupId, int $actorId, string $type, string $note): void
    {
        DB::table('pool_events')->insert(['group_id' => $groupId, 'user_id' => $actorId, 'type' => $type, 'note' => $note, 'created_at' => now()]);
    }
}
