import axiosInstance from "./axiosInstance";

/**
 * Download a backend file endpoint (CSV/ZIP) to the browser.
 */
export async function downloadFile(url: string, fileName?: string) {
  const response = await axiosInstance.get(url, {
    responseType: "blob",
  });

  const blob = new Blob([response.data], {
    type: response.headers["content-type"] || "application/octet-stream",
  });

  const name =
    fileName ||
    getFileNameFromContentDisposition(
      response.headers["content-disposition"] as string | undefined,
    ) ||
    "download";

  const link = document.createElement("a");
  link.href = window.URL.createObjectURL(blob);
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(link.href);
}

function getFileNameFromContentDisposition(header?: string): string | null {
  if (!header) return null;
  const match = /filename=\"?([^\";]+)\"?/i.exec(header);
  return match?.[1] ?? null;
}

