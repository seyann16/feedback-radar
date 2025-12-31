import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CSVUploadZone from "../CSVUploadZone";

// Mock the stores and axios
jest.mock("../../stores/useUIStore", () => ({
  useUIStore: () => ({
    addToast: jest.fn(),
  }),
}));

jest.mock("../../stores/useWorkspaceStore", () => ({
  useWorkspaceStore: () => ({
    currentWorkspace: { id: 1, name: "Test Workspace" },
  }),
}));

jest.mock("../../lib/axiosInstance", () => ({
  post: jest.fn(() => Promise.resolve({ data: {} })),
}));

describe("CSVUploadZone", () => {
  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks();
  });

  it("renders the upload zone", () => {
    render(<CSVUploadZone />);

    expect(screen.getByText(/Upload CSV file/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Drag & drop or click to browse/i)
    ).toBeInTheDocument();
  });

  it("shows error for invalid file type", async () => {
    render(<CSVUploadZone />);

    const file = new File(["test"], "test.pdf", { type: "application/pdf" });

    // Create a data transfer object for the drop event
    const dataTransfer = {
      files: [file],
      type: ["Files"],
    };

    const dropzone = screen.getByText(/Upload CSV file/i).closest("div")!;

    fireEvent.drop(dropzone, {
      dataTransfer,
    });

    await waitFor(() => {
      expect(screen.getByText(/File must be a CSV/i)).toBeInTheDocument();
    });
  });

  it('accepts valid CSV files and shows preview', async () => {
    render(<CSVUploadZone />);

    const csvContent = "text,source\n\"Great product!\",app_store\n\"Needs improvement\",support_ticket";
    const file = new File([csvContent], 'feedback.csv', { type: 'text/csv' });

    const dataTransfer = {
      files: [file],
      types: ['Files'],
    };

    const dropzone = screen.getByText(/Upload CSV file/i)!;

    fireEvent.drop(dropzone, {
      dataTransfer,
    });

    await waitFor(() => {
      expect(screen.getByText('feedback.csv')).toBeInTheDocument();
      expect(screen.getByText('2 rows')).toBeInTheDocument();
    });
  });

  it('shows file size validation error', async () => {
    render(<CSVUploadZone />);

    // Create a large file (6MB)
    const largeFile = new File([new ArrayBuffer(6 * 1024 * 1024)], 'large.csv', { type: 'text/csv' });

    const dataTransfer = {
      files: [largeFile],
      types: ['Files'],
    };

    const dropzone = screen.getByText(/Upload CSV file/i).closest('div')!;

    fireEvent.drop(dropzone, {
      dataTransfer,
    });

    await waitFor(() => {
      expect(screen.getByText(/File is too large/i)).toBeInTheDocument();
    });
  });

  it('clears preview when cancel button is clicked', async () => {
    const user = userEvent.setup();
    render(<CSVUploadZone />);

    const csvContent = "text\n\"Test feedback\"";
    const file = new File([csvContent], 'test.csv', { type: 'text/csv' });

    const dataTransfer = {
      files: [file],
      types: ['Files'],
    };

    const dropzone = screen.getByText(/Upload CSV file/i).closest('div')!;

    fireEvent.drop(dropzone, {
      dataTransfer,
    });

    await waitFor(() => {
      expect(screen.getByText('test.csv')).toBeInTheDocument();
    });

    const cancelButton = screen.getByText('Cancel');
    await user.click(cancelButton);

    await waitFor(() => {
      expect(screen.queryByText('test.csv')).not.toBeInTheDocument();
      expect(screen.getByText(/Upload CSV file/i)).toBeInTheDocument();
    });
  });
});
