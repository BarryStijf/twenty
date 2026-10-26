export const MAILY_VARIABLES = [
  { name: 'voornaam', label: 'Voornaam', nativeName: 'name.firstName' },
  { name: 'achternaam', label: 'Achternaam', nativeName: 'name.lastName' },
  { name: 'volledige_naam', label: 'Volledige naam', nativeName: 'fullName' },
  { name: 'email', label: 'E-mail', nativeName: 'emails.primaryEmail' },
  { name: 'bedrijf', label: 'Bedrijf', nativeName: 'company.name' },
  { name: 'projectnaam', label: 'Projectnaam', nativeName: 'projectnaam' },
  { name: 'adres', label: 'Adres', nativeName: 'adres.addressStreet1' },
  {
    name: 'klantadviseur',
    label: 'Klantadviseur',
    nativeName: 'klantadviseur.name',
  },
] as const;

export const resolveMailyVariable = (
  name: string,
  availableNames: ReadonlySet<string>,
): string => {
  const definition = MAILY_VARIABLES.find((variable) => variable.name === name);
  if (!definition || !availableNames.has(definition.nativeName)) {
    throw new Error(
      `Variable "${name}" is not supported by this workspace's native campaign renderer.`,
    );
  }
  return `{{${definition.nativeName}}}`;
};
