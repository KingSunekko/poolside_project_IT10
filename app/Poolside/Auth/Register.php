<?php

namespace App\Poolside\Auth;

use App\Models\User;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Schema;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\HtmlString;

class Register extends \Filament\Auth\Pages\Register
{
    protected static string $layout = 'poolside.auth.layout';

    public static function isOpen(): bool
    {
        return (bool) DB::table('pool_settings')->where('id', 1)->value('registration_open');
    }

    public function mount(): void
    {
        abort_unless(self::isOpen(), 403);
        parent::mount();
    }

    protected function beforeRegister(): void
    {
        abort_unless(self::isOpen(), 403);
    }

    public static function usernameField(): TextInput
    {
        return TextInput::make('username')->regex('/^[a-zA-Z0-9_]{3,30}$/')
            ->helperText('3 to 30 letters, numbers or underscores.')
            ->mutateStateForValidationUsing(fn (?string $state): ?string => filled($state) ? strtolower($state) : null)
            ->dehydrateStateUsing(fn (?string $state): ?string => filled($state) ? strtolower($state) : null)
            ->unique(User::class, ignoreRecord: true);
    }

    public static function phoneField(): TextInput
    {
        return TextInput::make('phone')->tel()->regex('/^\+?[0-9][0-9 ()-]{5,21}[0-9]$/')->maxLength(24);
    }

    public function form(Schema $schema): Schema
    {
        return $schema->components([
            $this->getNameFormComponent(),
            self::usernameField()->required(),
            $this->getEmailFormComponent(),
            self::phoneField(),
            $this->getPasswordFormComponent(),
            $this->getPasswordConfirmationFormComponent(),
        ]);
    }

    public function hasLogo(): bool
    {
        return false;
    }

    public function getSubheading(): HtmlString
    {
        return new HtmlString('Already a member? '.$this->loginAction->toHtml());
    }

    public function getHeading(): string
    {
        return 'Create your account';
    }
}
