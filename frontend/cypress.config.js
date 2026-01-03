const { defineConfig } = require("cypress");

export default defineConfig({
    e2e: {
        baseUrl: 'http://localhost:5173',
        viewportWidth: 1920,
        viewportHeight: 1080,
        specPattern: 'cypress/e2e/**/*.cy.{js, jsx,ts,tsx}',
        supportFile: false,
        setupNodeEvents(on, config) {

        },
    },
});