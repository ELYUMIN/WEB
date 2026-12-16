---
name: elyum-web-i18n
description: >-
  Traductions du site ELYUM et du livre blanc (fr, en, de, it, es, nl, pt, ru, zh, ja) : où vivent les textes,
  comment ajouter ou modifier une clé dans les 10 langues, règles de style par langue, typographie chinoise et
  japonaise, régénération du livre blanc. À charger dès qu'un texte visible est ajouté, modifié ou supprimé,
  ou qu'une langue est relue ou corrigée.
---

# elyum-web-i18n : les 10 langues avancent ensemble

## Où sont les textes

| Texte | Français | Autres langues |
|---|---|---|
| Page (titres, paragraphes, boutons, libellés) | en ligne dans `www/index.html`, élément portant `data-i18n="clé"` | `www/assets/i18n.js`, même clé dans chaque bloc `en: {…}`, `de: {…}`… |
| Messages du script (erreurs du formulaire, titre de la page…) | dictionnaire `const FR = {…}` dans le `<script>` de `index.html` | `www/assets/i18n.js` |
| Noms de pays (indicatifs) | générés par `Intl.DisplayNames` | automatiques, rien à traduire |
| Livre blanc | `livre-blanc-source/i18n/fr.json` | `livre-blanc-source/i18n/xx.json` (mêmes clés) |
| Carrousel LinkedIn | `linkedin/carrousel.html` (français seulement) | — |

## Ajouter ou modifier un texte

1. Français : modifier le texte dans `index.html`. Pour un nouvel élément, lui donner `data-i18n="section.cle"` :
   le nom suit le préfixe de la section (`s4.` offres, `hq.` siège, `l.` libellés du formulaire, `js.` messages du script…).
2. Les 9 autres langues : ajouter ou modifier la même clé dans chaque bloc de `www/assets/i18n.js`. La valeur peut
   contenir du HTML simple (`<br>`, `<b>`, `<span class='mut'>`), comme en français.
3. `node tools/check-i18n.mjs` doit répondre `OK`.
4. Auditer au moins `fr`, une langue longue (`de` ou `ru`) et `ja` : `node tools/audit.mjs local --lang fr,de,ja`.
5. Dans la PR, lister les clés touchées et écrire : **« traductions faites par un agent, à faire relire par des
   locuteurs natifs »**, en priorité zh, ja et ru.

Supprimer un texte : retirer l'élément **et** la clé dans les 9 blocs (sinon la clé devient « inutilisée »).

## Glossaire : un terme, une traduction par langue

Termes de référence, relevés sur le site en ligne. Un nouveau texte les reprend tels quels ; un terme nouveau
s'ajoute ici dans la PR qui l'introduit (agent `@elyum-web-traducteur`).

| Français | en | de | it | es | nl | pt | ru | zh | ja |
|---|---|---|---|---|---|---|---|---|---|
| registre (le registre E.T.D.L) | ledger | Ledger | registro | registro | grootboek | registo | реестр | 账本 | 台帳 |
| registre distribué | distributed ledger | Distributed Ledger | registro distribuito | registro distribuido | gedistribueerd grootboek | registo distribuído | распределённый реестр | 分布式账本 | 分散型台帳 |
| finance tokenisée | tokenised finance | tokenisierte Finanzen | finanza tokenizzata | finanzas tokenizadas | getokeniseerde financiën | finanças tokenizadas | токенизированные финансы | 代币化金融 | トークン化金融 |
| actifs numériques tokenisés | tokenised digital assets | tokenisierte digitale Vermögenswerte | asset digitali tokenizzati | activos digitales tokenizados | getokeniseerde digitale activa | ativos digitais tokenizados | токенизированные цифровые активы | 代币化数字资产 | トークン化デジタル資産 |
| token | token | Token | token | token | token | token | токен | 代币 | トークン |
| site (l'un des dix) | site | Standort | sito | sede | locatie | local | площадка | 站点 | 拠点 |
| consensus | consensus | Konsens | consenso | consenso | consensus | consenso | консенсус | 共识 | コンセンサス |
| Zero Trust, « zéro confiance » | Zero Trust | Zero Trust | Zero Trust | Zero Trust | Zero Trust | Zero Trust | Zero Trust | 零信任 | ゼロトラスト |
| post-quantique | post-quantum | Post-Quanten- | post-quantistico | poscuántico | post-kwantum | pós-quântico | постквантовый | 后量子 | 耐量子 |
| souveraineté | sovereignty | Souveränität | sovranità | soberanía | soevereiniteit | soberania | суверенитет | 主权 | 主権 |
| souverain (adj.) | sovereign | souverän | sovrano | soberano | soeverein | soberano | суверенный | 主权 | 主権型（titre principal : 欧州主権の） |
| actifs réels | real-world assets | Realwerte | asset reali | activos reales | reële activa | ativos reais | реальные активы | 现实资产 | 実物資産 |
| permissionné | permissioned | genehmigungsbasiert | permissioned | permisionado | permissioned | permissionado | разрешительный | 许可型 | 許可型 |
| conforme, conformité réglementaire | compliant, regulatory compliance | konform, regulatorische Konformität | conforme, conformità normativa | conforme, cumplimiento normativo | conform, naleving van regelgeving | conforme, conformidade regulamentar | в рамках регулирования, соответствие требованиям регуляторов | 合规, 监管合规 | 規制に準拠した, 規制への準拠 |
| finance réglementée | regulated finance | regulierter Finanzsektor | finanza regolamentata | finanzas reguladas | gereguleerde financiële sector | finanças reguladas | регулируемые финансы | 受监管的金融 | 規制下の金融 |
| hébergement, hébergé (en Europe) | hosting, hosted | Hosting, gehostet | hosting, ospitato | alojamiento, alojado | hosting, gehost | alojamento, alojado | хостинг, размещён | 托管 | ホスティング, ホストされた |
| disponibilité visée | target availability | angestrebte Verfügbarkeit | disponibilità obiettivo | disponibilidad objetivo | beoogde beschikbaarheid | disponibilidade visada | целевая доступность | 目标可用性 | 目標可用性 |
| démonstration (démo) | demo | Demo | demo | demostración | demo | demonstração | демонстрация | 演示 | デモ |
| livre blanc | white paper | Whitepaper | white paper | libro blanco | whitepaper | livro branco | White paper | 白皮书 | ホワイトペーパー |
| mentions légales | legal notice | Impressum | note legali | aviso legal | juridische informatie | informações legais | правовая информация | 法律声明 | 法的情報 |
| éditeur (du site) | publisher | Herausgeber | editore | editor | uitgever | editor | издатель | 网站发布者 | 運営者 |
| directeur de la publication | publication director | Verantwortlich für den Inhalt | direttore della pubblicazione | director de la publicación | verantwoordelijke uitgever | diretor da publicação | ответственный за публикацию | 发布负责人 | 発行責任者 |
| hébergement (du site) | hosting | Hosting | hosting | alojamiento | hosting | alojamento | хостинг | 网站托管 | ホスティング |
| données personnelles | personal data | personenbezogene Daten | dati personali | datos personales | persoonsgegevens | dados pessoais | персональные данные | 个人数据 | 個人情報 |
| SAS (forme juridique, non traduite) | SAS (simplified joint-stock company) | SAS (vereinfachte Aktiengesellschaft) | SAS (società per azioni semplificata) | SAS (sociedad por acciones simplificada) | SAS (vereenvoudigde naamloze vennootschap) | SAS (sociedade por ações simplificada) | SAS (упрощённое акционерное общество) | SAS（简化股份公司） | SAS（簡易株式会社） |
| Directeur Général (titre) | Managing Director | Geschäftsführer | Direttore Generale | Director General | algemeen directeur | Diretor-Geral | генеральный директор | 总经理 | 代表取締役 |

Pourcentages : dans la rangée de chiffres clés, le compteur (`data-suffix="&nbsp;%"`) affiche « 100 % » avec une
espace insécable dans **toutes** les langues ; un pourcentage écrit à côté (`kf2n`) suit donc la même forme
(`99.99&nbsp;%`, `99,99&nbsp;%`) pour que la rangée reste homogène. Dans un texte courant, chaque langue garde son usage
(`100%` en anglais, italien, néerlandais, portugais, chinois et japonais ; `100&nbsp;%` en allemand, espagnol, russe).

Chinois et japonais : une espace sépare toujours un mot latin (ELYUM, E.T.D.L, ZK, OVHcloud, IT, PDF) des caractères
voisins (`ELYUM を選ぶ`, `E.T.D.L 上的代币`), comme partout ailleurs sur le site.
Exception : dans un **titre `.split`** (découpé caractère par caractère), chaque espace ajoute un point de coupure ;
vérifier la coupure en capture à 1400 et 390 px avant d'en ajouter. `why.h2` ja reste `なぜELYUMなのか？` (avec espaces,
« か？ » partait seul à la ligne à 390 px) et `hero.h1` ja garde `欧州の主権型分散台帳` (avec 分散型台帳, le mot se
coupait en « 分 / 散型台帳 » à 1400 px).

## Style par langue

- **Registre** : vouvoiement ou forme polie partout (`vous`, `Sie`, `voi`/`Lei` selon le texte existant, `usted`,
  `u`, `o senhor`/forme neutre, `Вы`, `您`, です・ます). Garder celui déjà en place dans la langue.
- **Typographie française** : espace insécable fine avant `? ! ; :` (`&#8239;`) et dans les nombres (`10&nbsp;millions`),
  guillemets « … ». **Exception, les grands titres `.split`** : `&nbsp;` avant `? ! : ;`, car l'espace fine est presque
  invisible dans la police des titres (« Qu'est-ce qu'un token&nbsp;? »).
- **Termes fixes, jamais traduits** : ELYUM, E.T.D.L, ETDL, DLT, ZK, L1/L2, Pontes, Appia, GINCA, noms des villes du
  réseau tels qu'ils sont dans `cities`. Dans les mentions légales : noms de sociétés et de personnes, adresses
  postales, « RCS Montpellier » et les numéros, e-mails, téléphone restent tels quels.
- **Langues longues** (de, ru, nl) : vérifier que les boutons et titres tiennent sur téléphone (capture 390 px).

### Mots longs dans les grands titres (allemand, néerlandais, russe)

Les titres de section sont très grands (jusqu'à 96 px) : un mot composé (« Hochtechnologie », « hoogtechnologie »)
peut ne pas tenir dans sa colonne. Chromium sous Linux n'a pas de dictionnaire de césure : sans aide, le mot est coupé
n'importe où, sans trait d'union. Placer un **trait d'union conditionnel** `\u00ad` à la jonction naturelle du mot
dans `i18n.js` (`"Hoch\u00adtechnologie"`) : invisible, il ne s'affiche que si le mot doit se couper. Vérifier avec
`auditer_site` (débordement) et une capture de la section dans la langue concernée.

## Chinois et japonais

- Les titres `.split` sont découpés caractère par caractère : la ponctuation (`。、，」）`) et les petits kana
  (`ゃゅょっ`, `ー`) restent collés au caractère voisin grâce à l'expression de `splitEl`. Ne pas la simplifier :
  l'audit signale toute ponctuation orpheline.
- Ponctuation pleine chasse (`，。：（）`) dans les phrases, mais pas autour des sigles latins.
- La classe `cjk` sur `<html>` assouplit le découpage des titres : la conserver.

## Livre blanc

```bash
python3 livre-blanc-source/build.py www            # toutes les langues
python3 livre-blanc-source/build.py www de ru      # certaines langues
```

Outils nécessaires : `chromium` et `poppler-utils`. Le script réduit la typographie d'une page qui déborde ; il affiche
le nombre de pages de chaque PDF, qui **doit rester à 12**. Les fichiers générés (`www/livre-blanc*.html`,
`www/assets/ELYUM-livre-blanc-ETDL-xx.pdf`) vont dans la même PR que les textes. Ne jamais éditer les fichiers
générés à la main. Le livre blanc est public : ni chiffres du plan d'affaires, ni détails brevetables, ni noms
d'équipe (sauf le fondateur). Voir `livre-blanc-source/LISEZMOI.md`.
