<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->unsignedBigInteger('last_group_id')->nullable();
        });
        Schema::table('pool_groups', function (Blueprint $t) {
            $t->string('description', 500)->nullable();
            $t->mediumText('picture')->nullable();
            $t->string('category')->default('Other');
            $t->string('privacy')->default('Private');
            $t->unsignedInteger('member_limit')->nullable();
            $t->unsignedBigInteger('goal')->nullable();
            $t->string('code')->nullable()->unique();
            $t->timestamp('code_expires_at')->nullable();
            $t->timestamp('archived_at')->nullable();
            $t->timestamp('created_at')->nullable();
        });
        Schema::table('pool_members', function (Blueprint $t) {
            $t->boolean('treasurer')->default(false);
            $t->timestamp('joined_at')->nullable();
            $t->timestamp('left_at')->nullable();
        });
        Schema::table('pool_events', function (Blueprint $t) {
            $t->string('type')->nullable();
        });
        Schema::create('pool_invitations', function (Blueprint $t) {
            $t->id();
            $t->foreignId('group_id')->constrained('pool_groups');
            $t->foreignId('sender_id')->constrained('users');
            $t->foreignId('recipient_id')->constrained('users');
            $t->string('status')->default('pending');
            $t->string('message', 500)->nullable();
            $t->timestamp('expires_at');
            $t->timestamps();
            $t->index(['recipient_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pool_invitations');
        Schema::table('pool_events', fn (Blueprint $t) => $t->dropColumn('type'));
        Schema::table('pool_members', fn (Blueprint $t) => $t->dropColumn(['treasurer', 'joined_at', 'left_at']));
        Schema::table('pool_groups', function (Blueprint $t) {
            $t->dropUnique(['code']);
            $t->dropColumn(['description', 'picture', 'category', 'privacy', 'member_limit', 'goal', 'code', 'code_expires_at', 'archived_at', 'created_at']);
        });
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('last_group_id'));
    }
};
