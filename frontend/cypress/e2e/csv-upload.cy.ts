describe("CSV Upload Flow", () => {
  beforeEach(() => {
    // Mock API Responses
    cy.intercept("POST", "**/api/workspaces/*/upload-csv", {
      statusCode: 202,
      body: {
        message: "CSV uploaded successfully. Processing started.",
        job_id: "test-job-123",
        file_name: "feedback.csv",
        file_size: 1024,
        workspace_id: 1,
      },
    }).as("uploadCsv");

    cy.intercept("GET", "**/api/workspaces/*/upload-status/*", {
      statusCode: 200,
      body: {
        job_id: "test-job-123",
        status: "completed",
        progress: 100,
        estimated_completion: new Date().toISOString(),
        processed_rows: 5,
        total_rows: 5,
      },
    }).as("uploadStatus");

    // Login
    cy.visit("/login");
    cy.get('input[name="email"]').type("test@example.com");
    cy.get('input[name="password"]').type("password123");
    cy.get('button[type="submit"]').click();

    // Wait for dashboard to load
    cy.url().should("include", "/dashboard");
  });

  it("completes full CSV upload flow", () => {
    // Navigate to upload page
    cy.get('a[href="/upload"]').click();
    cy.url().should("include", "/upload");

    // Upload CSV file
    cy.fixture("test.csv").then((fileContent) => {
      cy.get('input[type="file"]').selectFile({
        contents: Cypress.Buffer.from(fileContent),
        fileName: "test.csv",
        mimeType: "text/csv",
      });
    });

    // Check preview appears
    cy.contains("test.csv").should("be.visible");
    cy.contains("5 rows").should("be.visible");

    // Click upload button
    cy.contains("Upload & Process").click();

    // Wait for API call
    cy.wait("@uploadCsv");

    // Check for success toast
    cy.contains("CSV Upload Started").should("be.visible");
    cy.contains("Processing 5 rows in background").should("be.visible");

    // Navigate back to dashboard
    cy.get('a[href="/dashboard"]').click();

    // Check dashboard shows updated data
    cy.contains("Feedback processed: 5").should("be.visible");
  });

  it("shows error for invalid file type", () => {
    cy.visit("/upload");

    // Upload invalid file
    cy.fixture("test.pdf").then((fileContent) => {
      cy.get("input[type=file]").selectFile({
        contents: Cypress.Buffer.from(fileContent),
        fileName: 'test.pdf',
        mimeType: 'application/pdf',
      });
    });

    // Check error message
    cy.contains('File must be a CSV').should('be.visible');
  });

  it('shows quota warning when approaching limit', () => {
    // Mock workspace with high usage
    cy.intercept('GET', '**/api/workspaces/*', {
        statusCode: 200,
        body: {
            id: 1,
            name: 'Test Workspace',
            ai_calls_today: 95,
            settings: {},
        }
    }).as('getWorkspace');

    cy.visit('/upload');
    cy.wait('@getWorksapce');
    // Check quota warning is visible
    cy.contains('95 / 100').should('be.visible');
    cy.get('.bg-primary-600').should('have.css', 'width', '95%');
  });
});
