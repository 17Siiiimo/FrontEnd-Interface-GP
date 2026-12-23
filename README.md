# Portail Financial Analyst — frontend

Frontend autonome React, TypeScript, Vite et Tailwind. Il reprend l’interface du portail CIH pour les deux parcours actuellement demandés :

- **AnalyseCIH → Vue d’ensemble bancaire** : `/analyse-cih/analyse-marche?vue=overview`
- **Financial Table Extractor** : `/financial-table-extractor`

Le frontend utilise le CSV GPBM local pour le tableau de bord bancaire. **Financial Table Extractor** envoie le PDF et les tableaux sélectionnés à l’API FastAPI du projet `BACKEND-Financial Extractor`, suit le job et affiche les résultats et leur validation.

## Démarrer

```powershell
npm ci
npm run dev
```

Ouvrir l'URL affichée par Vite (`http://localhost:5173` si ce port est libre). Le tableau de bord bancaire sélectionne le fichier GPBM complet le plus récent dans `data/`. Pour utiliser Financial Table Extractor, démarrer également le backend depuis `C:\Users\Pks\Desktop\BACKEND-Financial Extractor` :

```powershell
python -m pip install -r API/requirements.txt
python -m uvicorn API.app:app --host 127.0.0.1 --port 8000 --workers 1
```

Le backend nécessite aussi les dépendances Python du pipeline décrites dans son `API/README.md`. Pour vérifier le frontend :

```powershell
npm run lint
npm run test
npm run build
```

La build statique se trouve dans `dist/` et reste exclue du dépôt. Le serveur qui héberge la build doit renvoyer `index.html` pour les routes de l’application.

## Sources externes

| Variable | Usage | Valeur par défaut |
| --- | --- | --- |
| `VITE_BANK_MARKET_DATA_URL` | Source distante facultative des données du tableau bancaire | `/api/bank-market/global` |
| `VITE_API_BASE_URL` | Origine FastAPI de l’extracteur pour un accès direct, sans suffixe `/api` | vide : requêtes relatives `/api` |
| `DEV_API_PROXY_TARGET` | Cible locale du proxy Vite `/api`, uniquement en développement | `http://127.0.0.1:8000` |

Pendant le développement, Vite transmet les requêtes `/api` à `DEV_API_PROXY_TARGET`. Si le frontend accède directement à FastAPI ou si la build est servie sur un autre domaine, définir `VITE_API_BASE_URL` avant `npm run build` et autoriser l’origine du frontend côté API. En production, la source bancaire distante reste facultative ; si elle est utilisée sur un autre domaine, définir `VITE_BANK_MARKET_DATA_URL` avant le build. Les variables `VITE_*` sont intégrées au navigateur : ne jamais y mettre de secret.

### Contrat de l’extracteur

`POST /api/extractions` reçoit le PDF dans le champ `file` et lance l’extraction des sept tableaux : Actif, Passif et CPC consolidés, puis Actif, Passif, CPC et ESG sociaux. Le frontend interroge `GET /api/extractions/{job_id}` jusqu’à `completed` ou `failed`, puis lit `GET /api/extractions/{job_id}/results`. Les CSV sont affichés dans la page et téléchargeables avec `GET /api/extractions/{job_id}/artifacts/{table_id}/csv`. Chaque tableau conserve son état `validated`, `failed` ou `needs_review`.

L’API se trouve dans `BACKEND-Financial Extractor/api.py`. Depuis ce dossier backend, lancer `.\.venv\Scripts\python.exe api.py` ; l’environnement local contient les dépendances HTTP et utilise les dépendances du pipeline Python. Le modèle local de `Models/E5/multilingual-e5-small` est sélectionné automatiquement. Le port par défaut est `8000` ; pour utiliser `9000`, définir `PORT=9000` côté backend et `DEV_API_PROXY_TARGET=http://127.0.0.1:9000` avant `npm run dev` côté frontend. Les jobs sont conservés en mémoire et sont perdus au redémarrage du serveur ; lancer un seul processus Uvicorn. Le nom du PDF doit contenir un sigle bancaire reconnu et une période, par exemple `CP_CIH_Bank_T3_26.pdf` ou `ABB_Sept26.pdf`.

### Contrat de la vue bancaire

La page bancaire lit le CSV GPBM fourni et génère un JSON compact. Elle accepte le fichier initial `data/GPBM_DATA.csv` et les fichiers mensuels complets nommés `data/GPBM_DATA_MM_YYYY.csv` (par exemple `GPBM_DATA_10_2026.csv`). Lorsqu’un fichier mensuel existe, le plus récent selon l’année et le mois est sélectionné comme historique complet ; les fichiers ne sont jamais concaténés entre eux. En développement, l’ajout ou le remplacement d’un CSV GPBM reconnu déclenche sa validation, la génération du JSON et le rechargement de la page. En production, `npm run build` sélectionne le fichier le plus récent : un nouveau déploiement reste nécessaire après l’ajout d’un mois.

Le traitement conserve une provenance par enregistrement et les codes `credits`, `deposits`, `clientGross`, `clientNpl` et `clientProvisions`. Les blancs deviennent `null`, les doublons ou unités inattendues arrêtent la préparation, et le SHA-256 de la source accompagne les séries. Le JSON généré dans `public/data/` est exclu de Git ; l’environnement doit fournir au moins le fichier initial ou un CSV mensuel complet avant le démarrage ou le build. Pour utiliser un autre chemin fixe, définir la variable d’environnement `GPBM_CSV_PATH` avant `npm run prepare:data`.

La vue affiche une valeur absente comme N/D, utilise `Secteur Bancaire` comme dénominateur officiel des PDM, et conserve la provenance du fichier dans les infobulles et exports. La date annuelle ou trimestrielle retient le dernier arrêté de la période ; les mois ne sont jamais additionnés. La validation métier des définitions et du périmètre bancaire reste à confirmer avec la source GPBM.

## Organisation des fichiers

| Chemin | Rôle |
| --- | --- |
| `src/App.tsx` | Routes, redirections et chargement différé de chaque page. |
| `src/layout/` | En-tête CIH, navigation latérale et menu mobile du portail. |
| `src/pages/AnalyseCihPage.tsx` | Cadre de la vue bancaire et fournisseurs React. |
| `scripts/prepare-gpbm-data.mjs` | Validation et préparation du CSV GPBM pour le navigateur. |
| `src/bank-market/gpbmModel.ts` | Calculs de la vue et règles de périodes, PDM et risque. |
| `src/bank-market/overview/` | Filtres globaux, KPI, graphiques G01–G07 et tableau T01. |
| `src/financial-table-extractor/FinancialTableExtractorPage.tsx` | Page de l’extracteur, suivi du job et affichage des résultats. |
| `src/financial-table-extractor/api/financialExtractorApi.ts` | Types du contrat FastAPI et client HTTP de l’extracteur. |
| `src/financial-table-extractor/components/ExtractorSelectionPanel.tsx` | Import du PDF, type de comptes et sélection des tableaux. |
| `src/shared/components/ui/` | Composants d’interface utilisés par les deux parcours. |
| `src/assets/` et `public/` | Logo CIH et favicon. |

Les fichiers bruts de `data/`, les données générées dans `public/data/` et les rapports sont exclus par `.gitignore`. L’environnement de build doit fournir le CSV source complet le plus récent pour inclure le jeu préparé au déploiement.
