<?php

namespace App\Providers\Filament;

use App\Http\Middleware\EnsureActiveAccount;
use App\Poolside\Auth;
use Filament\Http\Middleware\Authenticate;
use Filament\Http\Middleware\AuthenticateSession;
use Filament\Http\Middleware\DisableBladeIconComponents;
use Filament\Http\Middleware\DispatchServingFilamentEvent;
use Filament\Panel;
use Filament\PanelProvider;
use Filament\Support\Colors\Color;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\View\Middleware\ShareErrorsFromSession;

class PoolsidePanelProvider extends PanelProvider
{
    public function panel(Panel $panel): Panel
    {
        return $panel
            ->brandName('Poolside')->registration(Auth\Register::class)->homeUrl(fn () => url('/poolside/dashboard'))
            ->id('poolside')
            ->path('poolside')
            ->login(Auth\Login::class)
            ->passwordReset(Auth\ForgotPassword::class, Auth\ResetPassword::class)
            ->favicon('favicon.ico')
            ->profile(Auth\EditProfile::class)
            ->spa()
            ->maxContentWidth('full')
            ->colors([
                'primary' => Color::Emerald,
            ])
            ->discoverPages(in: app_path('Poolside/Pages'), for: 'App\\Poolside\\Pages')->middleware([
                DisableBladeIconComponents::class,
                EncryptCookies::class,
                AddQueuedCookiesToResponse::class,
                StartSession::class,
                ShareErrorsFromSession::class,
                PreventRequestForgery::class,
                AuthenticateSession::class,
                SubstituteBindings::class,
                DispatchServingFilamentEvent::class,
            ])
            ->authMiddleware([
                EnsureActiveAccount::class,
                Authenticate::class,
            ], isPersistent: true);
    }
}
