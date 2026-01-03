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
      cy.get('input[type="file"]').selectFile(
        {
          contents: Cypress.Buffer.from(fileContent),
          fileName: "test.csv",
          mimeType: "text/csv",
        },
        { force: true }
      );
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
    cy.contains("Processing 3 rows in background").should("be.visible");
  });

  it("shows error for invalid file type", () => {
    cy.visit("/upload");

    // Fix: wait for the dropzone to be visible
    cy.get('[data-testid="csv-upload-zone"]', { timeout: 10000 }).should(
      "exist"
    );

    // Upload invalid file
    cy.fixture("test.pdf").then((fileContent) => {
      cy.get('[data-testid="csv-upload-input"]').selectFile(
        {
          contents: Cypress.Buffer.from(fileContent),
          fileName: "test.pdf",
          mimeType: "application/pdf",
        },
        { force: true }
      );
    });

    // Check error message
    cy.contains("Invalid file type. Please upload a CSV file.").should(
      "be.visible"
    );
  });

  it("shows quota warning when approaching limit", () => {
    cy.visit("/upload");

    cy.window().then((win) => {
      win.localStorage.setItem(
        "workspace-store",
        JSON.stringify({
          state: {
            currentWorkspace: {
              id: 1,
              name: "Efren Pongase's Workspace",
              role: "owner",
              ai_calls_today: 95,
            },
            workspaces: [
              {
                id: 1,
                name: "Efren Pongase's Workspace",
                role: "owner",
                ai_calls_today: 95,
              },
            ],
            version: 0,
          },
        })
      );
    });

    cy.contains("95 / 100").should("be.visible");
    cy.get(".bg-primary-600").should("have.css", "width", "95%");
  });
});
