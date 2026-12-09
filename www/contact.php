<?php
/*
 * Formulaire de contact : envoie le message du visiteur à contact@elyum.eu.
 *
 * Deux modes d'envoi :
 *  - par défaut, livraison directe aux serveurs de réception d'OVH (MX de elyum.eu), sans mot de passe ;
 *  - si le fichier contact-smtp.ini existe à côté du dossier WEB (hors du dépôt et hors du site publié),
 *    envoi authentifié par une boîte OVH (meilleure délivrabilité). Voir README.md.
 *
 * Réponse JSON : {"ok":true} ou {"ok":false,"error":"invalid|consent|rate|spam|send|method"}
 */

const DEST = 'contact@elyum.eu';
const RATE_MAX = 5;          // messages par adresse IP…
const RATE_WINDOW = 3600;    // …sur une heure
const MIN_DELAY = 3;         // secondes minimum entre l'affichage du formulaire et l'envoi (anti-robots)

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function reply(bool $ok, string $error = '', int $code = 200): void {
    http_response_code($code);
    echo json_encode($ok ? ['ok' => true] : ['ok' => false, 'error' => $error]);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') reply(false, 'method', 405);

/* Les requêtes doivent venir du site lui-même */
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && !preg_match('#^https://(test\.)?elyum\.eu$#', $origin)) reply(false, 'spam', 403);

/* --- Lecture et contrôle des champs --- */
/* tronque à $max caractères (UTF-8, sans l'extension mbstring) ; un texte en UTF-8 invalide devient vide */
$f = fn(string $k, int $max) => preg_match('/^.{0,' . $max . '}/su', trim(str_replace("\0", '', is_string($_POST[$k] ?? null) ? $_POST[$k] : '')), $m) ? trim($m[0]) : '';
$nom     = $f('nom', 120);
$email   = $f('email', 200);
$tel     = $f('telephone', 30);
$ind     = $f('indicatif', 5);
$pays    = strtoupper($f('pays', 2));
$profil  = $f('profil', 60);
$message = $f('message', 5000);
$langue  = preg_replace('/[^a-z]/', '', $f('lang', 5)) ?: 'fr';
$started = (int)($_POST['t'] ?? 0);

/* Champ piège invisible rempli, ou formulaire soumis trop vite : robot. On répond « ok » pour ne pas le renseigner. */
if (($_POST['site'] ?? '') !== '' || ($started && time() - intdiv($started, 1000) < MIN_DELAY)) reply(true);

$oneLine = fn(string $s) => preg_replace('/[\r\n\t]+/', ' ', $s);   // aucun retour à la ligne dans les en-têtes
$nom = $oneLine($nom); $tel = $oneLine($tel); $profil = $oneLine($profil);
if ($nom === '' || $message === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n]/', $email)) reply(false, 'invalid', 422);
if (($_POST['rgpd'] ?? '') !== '1') reply(false, 'consent', 422);
$profils = ['Investisseur', 'Institution financière', 'PSP / FinTech', 'Partenaire', 'Candidature', 'Autre'];
if (!in_array($profil, $profils, true)) $profil = 'Autre';

/* Téléphone au format international : +33 6 12 34 56 78 */
if ($tel !== '') {
    if (!preg_match('#^[0-9 .()/+-]+$#', $tel) || strlen(preg_replace('/\D/', '', $tel)) < 6) reply(false, 'phone', 422);
    if (preg_match('/^00\s*/', $tel)) $tel = '+' . preg_replace('/^00\s*/', '', $tel);
    if ($tel[0] !== '+' && preg_match('/^\+\d{1,4}$/', $ind)) {
        /* le 0 national disparaît avec l'indicatif (06… → +33 6…), sauf en Italie et à Saint-Marin où il se garde */
        $national = in_array($ind, ['+39', '+378'], true) ? $tel : preg_replace('/^0\s*/', '', $tel);
        $tel = "$ind $national";
        if (preg_match('/^[A-Z]{2}$/', $pays)) $tel .= " ($pays)";
    }
}

/* --- Limite d'envois par adresse IP (adresse hachée, effacée après une heure) --- */
$dir = sys_get_temp_dir() . '/elyum-contact';
@mkdir($dir, 0700, true);
$ipFile = $dir . '/' . hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . __FILE__);
$hits = array_filter(array_map('intval', @file($ipFile, FILE_IGNORE_NEW_LINES) ?: []), fn($t) => $t > time() - RATE_WINDOW);
if (count($hits) >= RATE_MAX) reply(false, 'rate', 429);
foreach (glob($dir . '/*') ?: [] as $old) if (filemtime($old) < time() - RATE_WINDOW) @unlink($old);

/* --- Construction du message --- */
$host = preg_match('/^(test\.)?elyum\.eu$/', $_SERVER['HTTP_HOST'] ?? '') ? $_SERVER['HTTP_HOST'] : 'elyum.eu';
$enc  = fn(string $s) => '=?UTF-8?B?' . base64_encode($s) . '?=';
$date = (new DateTime('now', new DateTimeZone('Europe/Paris')))->format('d/m/Y à H:i');

$body = "Nouveau message envoyé depuis le formulaire du site https://$host\n"
      . "Le $date\n\n"
      . "Nom        : $nom\n"
      . "E-mail     : $email\n"
      . "Téléphone  : " . ($tel !== '' ? $tel : '-') . "\n"
      . "Profil     : $profil\n"
      . "Langue     : " . strtoupper($langue) . "\n"
      . "Accord RGPD: oui\n\n"
      . "----- Message -----\n\n"
      . str_replace(["\r\n", "\r"], "\n", $message) . "\n\n"
      . "-------------------\n"
      . "Pour répondre, utilisez simplement « Répondre » : la réponse partira vers $email.\n";

$cfgFile = dirname(__DIR__, 2) . '/contact-smtp.ini';
$cfg = is_readable($cfgFile) ? parse_ini_file($cfgFile) : null;
$from = $cfg['from'] ?? ($cfg['user'] ?? "formulaire@$host");

$headers = [
    'Date: ' . date('r'),
    'From: ' . $enc('Site ELYUM') . " <$from>",
    'To: ' . DEST,
    'Reply-To: ' . $enc($nom) . " <$email>",
    'Subject: ' . $enc("Site $host : $profil, $nom"),
    'Message-ID: <' . bin2hex(random_bytes(12)) . "@$host>",
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    'X-Mailer: Formulaire ELYUM',
];
$data = implode("\r\n", $headers) . "\r\n\r\n" . chunk_split(base64_encode($body), 76, "\r\n");

/* --- Envoi SMTP --- */
function smtp_send(string $server, ?array $auth, string $from, string $to, string $data, string $helo): bool {
    $s = @stream_socket_client($server, $en, $es, 15);
    if (!$s) return false;
    stream_set_timeout($s, 20);
    $read = function () use ($s) {
        $out = '';
        while (($l = fgets($s, 1024)) !== false) { $out .= $l; if (strlen($l) < 4 || $l[3] === ' ') break; }
        return $out;
    };
    $cmd = function (string $c, array $okCodes) use ($s, $read) {
        if ($c !== '') fwrite($s, $c . "\r\n");
        $r = $read();
        return in_array((int)substr($r, 0, 3), $okCodes, true) ? $r : false;
    };
    $ok = $cmd('', [220]) && ($ehlo = $cmd("EHLO $helo", [250]));
    if ($ok && !str_starts_with($server, 'ssl://') && stripos($ehlo, 'STARTTLS') !== false) {
        $ok = $cmd('STARTTLS', [220])
           && stream_socket_enable_crypto($s, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)
           && $cmd("EHLO $helo", [250]);
    }
    if ($ok && $auth) {
        $ok = $cmd('AUTH LOGIN', [334]) && $cmd(base64_encode($auth['user']), [334]) && $cmd(base64_encode($auth['pass']), [235]);
    }
    $ok = $ok && $cmd("MAIL FROM:<$from>", [250]) && $cmd("RCPT TO:<$to>", [250, 251]) && $cmd('DATA', [354])
        && $cmd(preg_replace('/^\./m', '..', $data) . "\r\n.", [250]);
    @fwrite($s, "QUIT\r\n");
    fclose($s);
    return (bool)$ok;
}

$sent = false;
if ($cfg && !empty($cfg['user']) && !empty($cfg['pass'])) {
    $sent = smtp_send($cfg['server'] ?? 'ssl://ssl0.ovh.net:465', ['user' => $cfg['user'], 'pass' => $cfg['pass']], $from, DEST, $data, $host);
} else {
    $mx = [];
    if (getmxrr('elyum.eu', $hostsMx, $weights)) { array_multisort($weights, $hostsMx); $mx = $hostsMx; }
    foreach ($mx ?: ['mx0.mail.ovh.net', 'mx1.mail.ovh.net'] as $m) {
        if ($sent = smtp_send("tcp://$m:25", null, $from, DEST, $data, $host)) break;
    }
}

if (!$sent) {
    error_log('[contact.php] échec de l\'envoi vers ' . DEST);
    reply(false, 'send', 502);
}
$hits[] = time();
@file_put_contents($ipFile, implode("\n", $hits));
reply(true);
