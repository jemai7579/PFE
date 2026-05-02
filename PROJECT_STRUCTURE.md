# PixRoom+ Project Structure

## 1. General Architecture

- Frontend: located in `apps/web`
- Backend: located in `apps/api`

PixRoom+ is organized as a simple full-stack project. The frontend contains the user interface, and the backend contains the API, database connection, authentication, rooms, billing, uploads, and assistant logic.

## 2. Frontend Structure

```text
apps/web/
  public/
    favicon.png
  src/
    assets/
      pixroom-logo.png
    components/
      demo/
    contexts/
    hooks/
    layouts/
    lib/
    pages/
      app/
      demo/
      public/
    routes/
    styles/
    App.jsx
    main.jsx
  eslint.config.js
  index.html
  package.json
  vite.config.js
  vite.codex-run.config.js
```

- `public/`: contains public files used directly by the browser.
- `public/favicon.png`: stores the small icon shown in the browser tab.
- `src/`: contains the main React source code.
- `src/assets/`: stores frontend images and visual assets.
- `src/assets/pixroom-logo.png`: contains the PixRoom+ logo used in the interface.
- `src/components/`: groups reusable interface parts such as cards, banners, sidebars, and modals.
- `src/components/demo/`: contains small components used in the demo pages.
- `src/contexts/`: manages shared frontend state such as authentication and demo data.
- `src/hooks/`: contains reusable React hooks used by the frontend.
- `src/layouts/`: contains page layouts for public pages, demo pages, and connected app pages.
- `src/lib/`: groups helper files for API calls, authentication, demo data, pricing, and assistant context.
- `src/pages/`: contains the main pages displayed by the application.
- `src/pages/app/`: contains pages used after login, such as dashboard, rooms, billing, profile, and marketplace.
- `src/pages/demo/`: contains pages used to present the demo version of the application.
- `src/pages/public/`: contains public pages such as home, login, register, pricing, and demo.
- `src/routes/`: manages frontend routes and route protection.
- `src/styles/`: contains global CSS styles for the frontend.
- `src/App.jsx`: connects the main application component with the router.
- `src/main.jsx`: starts the React application in the browser.
- `eslint.config.js`: contains linting rules for the frontend code.
- `index.html`: is the main HTML file used by Vite.
- `package.json`: lists frontend dependencies and scripts.
- `vite.config.js`: contains the Vite configuration for the frontend.
- `vite.codex-run.config.js`: contains a local Vite configuration used for development runs.

## 3. Backend Structure

```text
apps/api/
  src/
    ai/
    config/
    controllers/
    middleware/
    models/
    routes/
    services/
    utils/
    app.js
    server.js
  uploads/
  .env
  .env.example
  eslint.config.js
  package.json
```

- `src/`: contains the main backend source code.
- `src/ai/`: stores knowledge and logic related to the PixRoom+ assistant.
- `src/config/`: contains backend configuration such as environment variables and database connection.
- `src/controllers/`: handles the main API actions for authentication, users, rooms, billing, marketplace, social features, and assistant requests.
- `src/middleware/`: contains middleware for authentication and error handling.
- `src/models/`: stores the database models used by MongoDB and Mongoose.
- `src/routes/`: groups the Express routes that connect API URLs to controllers.
- `src/services/`: contains service logic such as subscription handling.
- `src/utils/`: stores helper functions used by the backend.
- `src/app.js`: creates and configures the Express application.
- `src/server.js`: starts the backend server.
- `uploads/`: stores uploaded files during local development.
- `.env`: contains local environment variables for the backend.
- `.env.example`: shows the required environment variable names without private values.
- `eslint.config.js`: contains linting rules for the backend code.
- `package.json`: lists backend dependencies and scripts.

## 4. Root Structure

```text
pixroom/
  apps/
    api/
    web/
  .gitignore
  package-lock.json
  package.json
  README.md
  PROJECT_STRUCTURE.md
```

- `apps/`: contains the two main parts of the project, the frontend and the backend.
- `apps/web/`: contains the React frontend application.
- `apps/api/`: contains the Node.js and Express backend application.
- `.gitignore`: tells Git which files and folders should not be tracked.
- `package-lock.json`: stores the exact installed dependency versions.
- `package.json`: manages the root workspace scripts for running the frontend and backend.
- `README.md`: gives the main project description and basic setup information.
- `PROJECT_STRUCTURE.md`: explains the project structure in a simple way for presentation.

## 5. Presentation Note

The project structure was kept simple on purpose. The frontend and backend are separated clearly, while each part uses easy folder names that show what the files contain. This makes the project easier to understand, explain, develop, and maintain in an academic student project.

## Short Note About Generated Folders

Folders such as `node_modules` and `dist` are not included in the presentation structure because they are generated by installation or build commands. They are useful for running the project, but they are not part of the main source code organization.
