function toTitleCase(value: string): string {
  return value
    .split(" ")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getCountryName(countryCode: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(countryCode.toUpperCase()) || countryCode.toUpperCase();
  } catch {
    return countryCode.toUpperCase();
  }
}

export function getLocationQueryFromSlug(slug: string): string {
  const parts = slug.split("-").filter(Boolean);
  if (parts.length === 0) return slug;

  const countryCode = parts[parts.length - 1];
  const hasRegion = parts.length >= 3 && parts[parts.length - 2].includes("_");

  const regionPart = hasRegion ? parts[parts.length - 2] : "";
  const cityParts = hasRegion ? parts.slice(0, -2) : parts.slice(0, -1);
  const city = toTitleCase(cityParts.join(" ").replace(/-/g, " "));

  if (!countryCode || cityParts.length === 0) {
    return toTitleCase(slug.replace(/[-_]/g, " "));
  }

  const locationParts = [city];

  if (regionPart) {
    locationParts.push(toTitleCase(regionPart.replace(/_/g, " ")));
  }

  locationParts.push(getCountryName(countryCode));
  return locationParts.join(", ");
}
