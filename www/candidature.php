<?php
/*
 * Formulaire de candidature : envoie la candidature (et le CV, la lettre facultative) à recrutement@elyum.eu.
 *
 * Même fonctionnement que contact.php :
 *  - par défaut, livraison directe aux serveurs de réception d'OVH (MX de elyum.eu), sans mot de passe ;
 *  - si contact-smtp.ini existe à côté du dossier WEB (hors du dépôt), envoi authentifié par une boîte OVH.
 * Les fichiers ne sont jamais enregistrés sur le serveur : PHP les reçoit dans son dossier temporaire et les
 * efface à la fin de la requête ; ils partent uniquement en pièces jointes du message.
 *
 * Réponse JSON : {"ok":true} ou {"ok":false,"error":"invalid|consent|phone|link|poste|cv|size|type|rate|spam|send|method"}
 */

const DEST = 'recrutement@elyum.eu';
const RATE_MAX = 3;              // candidatures par adresse IP…
const RATE_WINDOW = 3600;        // …sur une heure
const MIN_DELAY = 3;             // secondes minimum entre l'ouverture du formulaire et l'envoi (anti-robots)
const MAX_FILE = 2 * 1024 * 1024; // 2 Mo par fichier (limite actuelle du serveur : upload_max_filesize)

/* Postes ouverts : clé envoyée par le site → intitulé français dans l'e-mail */
const POSTES = [
    'j1' => 'Ingénieur·e architecture MCP & IA',
    'j2' => 'Ingénieur·e infrastructures DevSecOps',
    'j3' => 'Chargé·e de communication',
    'j4' => 'Assistant·e de gestion & qualité',
];
/* Formats acceptés : extension → types détectés dans le contenu du fichier (et pas seulement d'après son nom) */
const FORMATS = [
    'pdf'  => ['application/pdf'],
    'doc'  => ['application/msword', 'application/x-ole-storage', 'application/CDFV2', 'application/vnd.ms-office'],
    'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip', 'application/octet-stream'],
    'odt'  => ['application/vnd.oasis.opendocument.text', 'application/zip', 'application/octet-stream'],
];

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function reply(bool $ok, string $error = '', int $code = 200): void {
    http_response_code($code);
    echo json_encode($ok ? ['ok' => true] : ['ok' => false, 'error' => $error]);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') reply(false, 'method', 405);

/* Envoi plus lourd que post_max_size : PHP vide alors $_POST et $_FILES */
if (empty($_POST) && (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) reply(false, 'size', 413);

/* Les requêtes doivent venir du site lui-même */
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && !preg_match('#^https://(test\.)?elyum\.eu$#', $origin)) reply(false, 'spam', 403);

/* --- Champs (tronqués à $max caractères UTF-8, sans l'extension mbstring absente du serveur) --- */
$f = fn(string $k, int $max) => preg_match('/^.{0,' . $max . '}/su', trim(str_replace("\0", '', is_string($_POST[$k] ?? null) ? $_POST[$k] : '')), $m) ? trim($m[0]) : '';
$nom     = $f('nom', 120);
$email   = $f('email', 200);
$tel     = $f('telephone', 30);
$lien    = $f('lien', 300);
$message = $f('message', 3000);
$poste   = $f('poste', 4);
$langue  = preg_replace('/[^a-z]/', '', $f('lang', 5)) ?: 'fr';
$started = (int)($_POST['t'] ?? 0);

/* Champ piège invisible rempli, ou formulaire soumis trop vite : robot. On répond « ok » sans rien envoyer.
   C'est aussi le moyen de tester le formulaire en ligne sans envoyer de vraie candidature (site=test). */
if (($_POST['site'] ?? '') !== '' || ($started && time() - intdiv($started, 1000) < MIN_DELAY)) reply(true);

$oneLine = fn(string $s) => preg_replace('/[\r\n\t]+/', ' ', $s);   // aucun retour à la ligne dans les en-têtes
$nom = $oneLine($nom); $tel = $oneLine($tel); $lien = $oneLine($lien);
if ($nom === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n]/', $email)) reply(false, 'invalid', 422);
if (!isset(POSTES[$poste])) reply(false, 'poste', 422);
if ($tel !== '' && (!preg_match('#^[0-9 .()/+-]+$#', $tel) || strlen(preg_replace('/\D/', '', $tel)) < 6)) reply(false, 'phone', 422);
if ($lien !== '' && !preg_match('#^https?://[^\s<>"]+$#i', $lien)) reply(false, 'link', 422);
if (($_POST['rgpd'] ?? '') !== '1') reply(false, 'consent', 422);

/* --- Fichiers : CV obligatoire, lettre facultative --- */
$finfo = new finfo(FILEINFO_MIME_TYPE);
$fichier = function (string $champ, string $prefixe, bool $requis) use ($finfo, $nom): ?array {
    $u = $_FILES[$champ] ?? null;
    if (!$u || !is_array($u) || is_array($u['error']) || $u['error'] === UPLOAD_ERR_NO_FILE) {
        if ($requis) reply(false, 'cv', 422);
        return null;
    }
    if (in_array($u['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) || $u['size'] > MAX_FILE) reply(false, 'size', 413);
    if ($u['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($u['tmp_name']) || $u['size'] === 0) reply(false, 'cv', 422);
    $ext = strtolower(pathinfo((string)$u['name'], PATHINFO_EXTENSION));
    if (!isset(FORMATS[$ext]) || !in_array($finfo->file($u['tmp_name']), FORMATS[$ext], true)) reply(false, 'type', 415);
    $contenu = file_get_contents($u['tmp_name']);
    /* .docx et .odt sont des archives ZIP : on vérifie la signature, pour ne pas accepter n'importe quel ZIP renommé */
    if (in_array($ext, ['docx', 'odt'], true) && !str_starts_with($contenu, "PK\x03\x04")) reply(false, 'type', 415);
    if ($ext === 'pdf' && !str_starts_with($contenu, '%PDF')) reply(false, 'type', 415);
    /* nom de fichier reconstruit côté serveur (jamais celui envoyé) : « CV - Prenom Nom.pdf » en ASCII */
    $ascii = trim(preg_replace('/[^A-Za-z0-9 -]+/', '', strtr($nom, [
        'à'=>'a','â'=>'a','ä'=>'a','á'=>'a','ã'=>'a','å'=>'a','ç'=>'c','é'=>'e','è'=>'e','ê'=>'e','ë'=>'e','í'=>'i','ì'=>'i','î'=>'i','ï'=>'i',
        'ñ'=>'n','ó'=>'o','ò'=>'o','ô'=>'o','ö'=>'o','õ'=>'o','ú'=>'u','ù'=>'u','û'=>'u','ü'=>'u','ý'=>'y','ÿ'=>'y','ß'=>'ss','œ'=>'oe','æ'=>'ae',
        'À'=>'A','Â'=>'A','Ä'=>'A','Á'=>'A','Ç'=>'C','É'=>'E','È'=>'E','Ê'=>'E','Ë'=>'E','Î'=>'I','Ï'=>'I','Ô'=>'O','Ö'=>'O','Ù'=>'U','Û'=>'U','Ü'=>'U','Ñ'=>'N','Œ'=>'OE',
    ])));
    $mimes = ['pdf' => 'application/pdf', 'doc' => 'application/msword', 'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'odt' => 'application/vnd.oasis.opendocument.text'];
    return ['nom' => $prefixe . ($ascii !== '' ? " - $ascii" : '') . ".$ext", 'type' => $mimes[$ext], 'data' => $contenu, 'taille' => $u['size']];
};
$cv     = $fichier('cv', 'CV', true);
$lettre = $fichier('lettre', 'Lettre de motivation', false);

/* --- Limite d'envois par adresse IP (adresse hachée, effacée après une heure) --- */
$dir = sys_get_temp_dir() . '/elyum-candidature';
@mkdir($dir, 0700, true);
$ipFile = $dir . '/' . hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . __FILE__);
$hits = array_filter(array_map('intval', @file($ipFile, FILE_IGNORE_NEW_LINES) ?: []), fn($t) => $t > time() - RATE_WINDOW);
if (count($hits) >= RATE_MAX) reply(false, 'rate', 429);
foreach (glob($dir . '/*') ?: [] as $old) if (filemtime($old) < time() - RATE_WINDOW) @unlink($old);

/* --- Construction du message (texte + pièces jointes) --- */
$host = preg_match('/^(test\.)?elyum\.eu$/', $_SERVER['HTTP_HOST'] ?? '') ? $_SERVER['HTTP_HOST'] : 'elyum.eu';
$enc  = fn(string $s) => '=?UTF-8?B?' . base64_encode($s) . '?=';
$date = (new DateTime('now', new DateTimeZone('Europe/Paris')))->format('d/m/Y à H:i');
$ko   = fn(int $o) => max(1, (int)round($o / 1024)) . ' Ko';
$intitule = POSTES[$poste];

$body = "Nouvelle candidature envoyée depuis le site https://$host\n"
      . "Le $date\n\n"
      . "Poste      : $intitule\n"
      . "Nom        : $nom\n"
      . "E-mail     : $email\n"
      . "Téléphone  : " . ($tel !== '' ? $tel : '-') . "\n"
      . "Lien       : " . ($lien !== '' ? $lien : '-') . "\n"
      . "Langue     : " . strtoupper($langue) . "\n"
      . "Accord RGPD: oui (conservation 2 ans au plus)\n"
      . "Pièces     : {$cv['nom']} ({$ko($cv['taille'])})" . ($lettre ? ", {$lettre['nom']} ({$ko($lettre['taille'])})" : '') . "\n\n"
      . "----- Motivation -----\n\n"
      . ($message !== '' ? str_replace(["\r\n", "\r"], "\n", $message) : '(non renseignée)') . "\n\n"
      . "----------------------\n"
      . "Pour répondre, utilisez simplement « Répondre » : la réponse partira vers $email.\n";

$cfgFile = dirname(__DIR__, 2) . '/contact-smtp.ini';
$cfg = is_readable($cfgFile) ? parse_ini_file($cfgFile) : null;
$from = $cfg['from'] ?? ($cfg['user'] ?? "formulaire@$host");

$b = 'elyum-' . bin2hex(random_bytes(12));
$headers = [
    'Date: ' . date('r'),
    'From: ' . $enc('Site ELYUM') . " <$from>",
    'To: ' . DEST,
    'Reply-To: ' . $enc($nom) . " <$email>",
    'Subject: ' . $enc("Candidature : $intitule, $nom"),
    'Message-ID: <' . bin2hex(random_bytes(12)) . "@$host>",
    'MIME-Version: 1.0',
    "Content-Type: multipart/mixed; boundary=\"$b\"",
    'X-Mailer: Formulaire ELYUM',
];
$parts = "--$b\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
       . chunk_split(base64_encode($body), 76, "\r\n");
foreach (array_filter([$cv, $lettre]) as $pj) {
    $parts .= "--$b\r\nContent-Type: {$pj['type']}; name=\"{$pj['nom']}\"\r\nContent-Transfer-Encoding: base64\r\n"
            . "Content-Disposition: attachment; filename=\"{$pj['nom']}\"\r\n\r\n"
            . chunk_split(base64_encode($pj['data']), 76, "\r\n");
}
$parts .= "--$b--\r\n";
$data = implode("\r\n", $headers) . "\r\n\r\n" . $parts;

/* --- Envoi SMTP (même fonction que contact.php) --- */
function smtp_send(string $server, ?array $auth, string $from, string $to, string $data, string $helo): bool {
    $s = @stream_socket_client($server, $en, $es, 15);
    if (!$s) return false;
    stream_set_timeout($s, 30);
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
    error_log('[candidature.php] échec de l\'envoi vers ' . DEST);
    reply(false, 'send', 502);
}
$hits[] = time();
@file_put_contents($ipFile, implode("\n", $hits));
reply(true);
