export const RESOURCE_TYPES = ["Notes", "Important Questions", "MCQ", "PYQ", "Formula Sheet", "Other"];

export function filterResources(resources, text = "", type = "") {
  const terms = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return resources.filter(resource => {
    if (type && resource.type !== type) return false;
    return terms.every(term => [resource.title, resource.description, resource.type].some(value => String(value || "").toLowerCase().includes(term)));
  });
}
