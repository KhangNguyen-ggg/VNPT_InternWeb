<?php

$envPath = dirname(__DIR__, 2) . '/.env';
if (!is_file($envPath)) {
    return;
}

foreach (file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
    $line = trim($line);
    if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
        continue;
    }

    [$key, $value] = explode('=', $line, 2);
    $key = trim($key);
    if ($key === '' || getenv($key) !== false) {
        continue;
    }

    $value = trim($value);
    $_ENV[$key] = $value;
    putenv("$key=$value");
}
