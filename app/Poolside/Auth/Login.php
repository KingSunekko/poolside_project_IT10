<?php

namespace App\Poolside\Auth;

use Filament\Forms\Components\TextInput;
use Filament\Schemas\Components\Component;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Support\HtmlString;

class Login extends \Filament\Auth\Pages\Login
{
    protected static string $layout = 'poolside.auth.layout';

    protected function getEmailFormComponent(): Component
    {
        return TextInput::make('email')->label('Email or username')->required()->autocomplete('username')->autofocus();
    }

    protected function getCredentialsFromFormData(#[\SensitiveParameter] array $data): array
    {
        $login = trim($data['email']);

        return [
            str_contains($login, '@') ? 'email' : 'username' => str_contains($login, '@') ? $login : strtolower($login),
            'password' => $data['password'],
            'active' => true,
        ];
    }

    public function hasLogo(): bool
    {
        return false;
    }

    public function getSubheading(): string|Htmlable|null
    {
        if (filled($this->userUndertakingMultiFactorAuthentication)) {
            return parent::getSubheading();
        }

        if (! Register::isOpen()) {
            return 'Registration is currently closed.';
        }

        return new HtmlString('New to Poolside? '.$this->registerAction->toHtml());
    }

    public function getHeading(): string
    {
        return 'Welcome back';
    }
}
