<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('username', 30)->nullable()->unique();
            $table->string('phone', 24)->nullable();
            $table->string('avatar')->nullable();
            $table->boolean('active')->default(true);
        });
        Schema::create('pool_admin_events', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('actor_id')->constrained('users');
            $table->foreignId('user_id')->nullable()->constrained('users');
            $table->string('action');
            $table->timestamp('created_at');
        });
        Schema::create('pool_settings', function (Blueprint $table): void {
            $table->id();
            $table->boolean('registration_open')->default(true);
        });
        DB::table('pool_settings')->insert(['id' => 1]);
    }

    public function down(): void
    {
        Schema::dropIfExists('pool_settings');
        Schema::dropIfExists('pool_admin_events');
        Schema::table('users', function (Blueprint $table): void {
            $table->dropUnique(['username']);
            $table->dropColumn(['username', 'phone', 'avatar', 'active']);
        });
    }
};
