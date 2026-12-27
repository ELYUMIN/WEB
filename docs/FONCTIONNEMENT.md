# Comment fonctionne le site ELYUM : diagrammes

Ce document montre en images comment une demande devient une modification en ligne : qui écrit l'issue,
ce que fait Claude (l'agent IA qui travaille sur le serveur), les agents spécialisés, les contrôles GitHub, puis la
mise en ligne sur https://test.elyum.eu et https://elyum.eu.
Le détail des règles est dans [AMELIORATION-CONTINUE.md](AMELIORATION-CONTINUE.md) et [../CLAUDE.md](../CLAUDE.md).

> Les diagrammes s'affichent directement sur GitHub. Dans un autre éditeur, il faut un aperçu « Mermaid ».

---

## 1. Vue d'ensemble : qui fait quoi

```mermaid
flowchart LR
    R(["👤 Responsable du site"])
    V(["👥 Collaborateurs,<br/>visiteurs"])

    subgraph GH["GitHub · dépôt ELYUMIN/WEB"]
        I["Issues<br/>(demandes)"]
        PR["Pull requests<br/>(propositions de modification)"]
        M[("Branche main<br/>= le site")]
        CI["Contrôles automatiques<br/>validate · audit · mise en page"]
    end

    subgraph SRV["Serveur (compte adm2)"]
        C["🤖 Claude<br/>(session Claude Code)"]
        A["Agents spécialisés<br/>traducteur · qualité · dev ·<br/>auditeur · communication"]
        T["Dossier publié<br/>/var/www/test.elyum.eu/WEB"]
    end

    subgraph WEB["Sites"]
        TEST["test.elyum.eu"]
        PROD["elyum.eu<br/>(production)"]
    end

    V -- écrivent --> I
    R -- "écrit / demande" --> I
    R -- "« occupe-toi de l'issue n »" --> C
    C -- lance --> A
    C -- lit --> I
    C -- "branche + PR" --> PR
    A -- "relisent, corrigent,<br/>posent le verdict" --> PR
    PR --> CI
    R -- "approuve et fusionne" --> M
    M -- "toutes les 10 min" --> T
    T --> TEST
    TEST -- "vérifié, puis 2 h plus tard" --> PROD
```

**À retenir :** Claude et les agents ne font que **proposer** (pull request). Seul le responsable **fusionne**, et
fusionner, c'est mettre en ligne.

---

## 2. Le parcours d'une demande, étape par étape

```mermaid
sequenceDiagram
    autonumber
    actor R as Responsable
    participant GH as GitHub
    participant C as Claude (serveur)
    participant TR as Agent traducteur
    participant Q as Agent qualité
    participant S as Serveur test.elyum.eu
    participant P as elyum.eu

    R->>GH: ouvre une issue (ou un tiers l'ouvre)
    R->>C: « occupe-toi de l'issue n »
    C->>GH: lit l'issue
    opt contenu réglementé ou demande ambiguë
        C->>R: questions (chiffres, mentions légales, personnes…)
        R-->>C: décision écrite
        C->>GH: décision notée dans l'issue
    end
    C->>C: copie de travail séparée (worktree), branche type/sujet
    C->>C: modifie HTML / CSS / textes dans les 10 langues
    C->>C: validation, audit navigateur, captures, comparaison de mise en page
    C->>GH: pousse la branche, ouvre la pull request
    GH->>GH: CI : validate, audit-navigateur, mise-en-page
    opt traductions à relire
        C->>TR: relire la PR
        TR->>GH: corrections + commentaire
    end
    C->>Q: contrôler la PR
    Q->>GH: statut « qualite » (succès ou échec) + commentaire
    Note over C,Q: si échec : Claude corrige, puis nouveau contrôle
    R->>GH: approuve et fusionne dans main
    S->>GH: récupère main (toutes les 10 min)
    S->>S: validation + audit automatiques → « candidat »
    Note over S,P: 2 h d'attente : on peut encore BLOQUER
    S->>P: publication (sauvegarde avant, contrôle après)
    C->>GH: vérifie en ligne, ferme l'issue
```

---

## 3. Les agents

```mermaid
flowchart TB
    C["🤖 Claude<br/>session principale<br/>reçoit vos demandes"]

    C --> DEV["@elyum-web-dev<br/>réalise une amélioration<br/>de bout en bout"]
    C --> TR["@elyum-web-traducteur<br/>10 langues, terminologie,<br/>typographie, livre blanc"]
    C --> Q["@elyum-web-qualite<br/>contrôle chaque PR,<br/>pose le statut « qualite »"]
    C --> AU["@elyum-web-auditeur<br/>contrôle le site en ligne,<br/>ouvre des issues"]
    C --> CO["@elyum-web-communication<br/>actualités, textes,<br/>messages LinkedIn (brouillons)"]

    DEV -. ouvre .-> PR(["Pull request"])
    TR -. ouvre ou corrige .-> PR
    CO -. ouvre .-> PR
    Q -. verdict sur .-> PR
    AU -. ouvre .-> ISS(["Issue"])
```

| Agent | Modifie le site ? | Ce qu'il rend |
|---|---|---|
| Claude (session principale) | oui, par PR | la PR, les réponses à vos questions |
| `@elyum-web-dev` | oui, par PR | une PR validée |
| `@elyum-web-traducteur` | oui, textes seulement, par PR | traductions, corrections, glossaire |
| `@elyum-web-communication` | oui, par PR | actualités ; messages LinkedIn à publier par un humain |
| `@elyum-web-qualite` | **jamais** | statut `qualite` + rapport ; peut **bloquer** la production |
| `@elyum-web-auditeur` | **jamais** | issues décrivant les défauts trouvés |

Quand vous le demandez (« pas besoin de l'agent qualité »), Claude fait un contrôle allégé et pose lui-même le
statut `qualite`, en le disant dans son commentaire.

---

## 4. Les garde-fous de GitHub avant une fusion

```mermaid
flowchart LR
    PR(["Pull request"]) --> V{"validate<br/>(CI)"}
    V -- vert --> Q{"qualite<br/>(agent qualité<br/>ou Claude)"}
    Q -- vert --> AP{"1 approbation<br/>humaine"}
    AP -- oui --> F["✅ Fusion possible<br/>(geste humain)"]
    V -- rouge --> X["⛔ Fusion refusée"]
    Q -- rouge --> X
    AP -- non --> X
```

Règle GitHub « AutoSyncMain » sur `main` : contrôles `validate` et `qualite` obligatoires, une approbation,
aucune exception. Personne ne pousse directement sur `main`, pas même Claude.

---

## 5. De la fusion à la production

```mermaid
flowchart TB
    F(["Fusion dans main<br/>(humain)"]) --> SYNC["Synchronisation<br/>toutes les 10 min<br/>~/auto-commit-web.sh"]
    SYNC --> TEST["🌐 test.elyum.eu<br/>à jour"]
    TEST --> VER["Vérification automatique<br/>5 min après<br/>~/verifier-test.sh :<br/>validation + audit 10 langues"]
    VER -- échec --> STOP1["Pas de candidat<br/>(ligne ALERTE dans le journal)"]
    VER -- OK --> CAND["Candidat à la publication<br/>publication/candidat.info"]
    CAND --> WAIT{"2 h écoulées ?<br/>toujours = main ?<br/>pas de fichier BLOQUER ?"}
    WAIT -- "nouvelle fusion" --> SYNC
    WAIT -- "BLOQUER" --> STOP2["⏸ Publication suspendue<br/>(seul un humain débloque)"]
    WAIT -- oui --> PUB["Publication (root)<br/>sauvegarde → copie → contrôle"]
    PUB -- "contrôle raté" --> BACK["↩ Sauvegarde remise<br/>+ blocage"]
    PUB -- OK --> PROD["🌐 elyum.eu à jour"]
    PROD --> AUD["Audit de production<br/>au passage suivant"]
```

**Délais :** test.elyum.eu change au plus 10 minutes après la fusion ; elyum.eu environ 2 h 15 après,
à condition qu'aucune autre fusion n'arrive entre-temps (chaque fusion relance les 2 h).

---

## 6. Ce qui reste toujours humain

```mermaid
flowchart LR
    subgraph H["👤 Réservé au responsable"]
        H1["Fusionner une PR<br/>(= mettre en ligne)"]
        H2["Décider du contenu réglementé :<br/>chiffres, rendements, mentions légales,<br/>données personnelles, personnes"]
        H3["Serveur : Apache, cron, messagerie,<br/>contact-smtp.ini, certificats"]
        H4["Débloquer la production,<br/>revenir en arrière"]
        H5["Règles GitHub<br/>(protection de main)"]
    end
    subgraph AG["🤖 Claude et les agents"]
        A1["Lire les issues, poser des questions"]
        A2["Modifier dans une branche, valider, ouvrir la PR"]
        A3["Traduire, contrôler, poser le statut qualite"]
        A4["Vérifier en ligne, fermer l'issue"]
        A5["Bloquer la production en cas de doute"]
    end
```

Sécurité : aucun mot de passe dans GitHub ; aucun vrai message envoyé par les formulaires pendant les tests ;
rien d'externe ajouté au site (pas de CDN, pas de cookie, pas de script de mesure d'audience ; les statistiques viennent des journaux du serveur, conservés 14 jours par logrotate).
