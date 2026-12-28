export async function shareFile(name: string, data: Uint8Array): Promise<void> {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data as BlobPart]));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
export const pickFile = () => new Promise<Uint8Array | null>((resolve) => {
  const i = document.createElement('input');
  i.type = 'file';
  i.onchange = async () => resolve(i.files?.[0] ? new Uint8Array(await i.files[0].arrayBuffer()) : null);
  i.oncancel = () => resolve(null);
  i.click();
});
