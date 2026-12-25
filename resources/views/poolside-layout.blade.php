<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}">
<title>{{ $title ?? 'Dashboard' }} · Poolside</title>
<link rel="stylesheet" href="{{ asset('poolside.css').'?v='.filemtime(public_path('poolside.css')) }}">
<link rel="stylesheet" href="{{ asset('css/poolside-shell.css') }}">
<link rel="stylesheet" href="{{ asset('css/poolside-friends.css') }}">
<link rel="stylesheet" href="{{ asset('css/poolside-groups.css') }}">
<script>
    document.documentElement.classList.toggle('dark', (localStorage.getItem('filament:theme:mode') === 'dark' || (localStorage.getItem('filament:theme:mode') === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)));
    document.documentElement.classList.toggle('compact', localStorage.getItem('poolside:compact') === 'true');
</script>
@livewireStyles
</head>
<body>
{{ $slot }}
@livewireScripts
<script src="{{ asset('poolside.js').'?v='.filemtime(public_path('poolside.js')) }}"></script>
</body>
</html>
