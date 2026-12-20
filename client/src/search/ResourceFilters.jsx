import React from "react";
import { RESOURCE_TYPES } from "./filters";

export default function ResourceFilters({ query, onQuery, type, onType, resources, typeFilter = true }) {
  const types = RESOURCE_TYPES.filter(kind => resources.some(resource => resource.type === kind));
  if (!resources.length) return null;
  return <div className="resource-filters">
    <label className="filter-search-label">
      <span>Search in this list</span>
      <input type="search" placeholder="Type a title, year or keyword…" value={query} onChange={e => onQuery(e.target.value)} />
    </label>
    {typeFilter && <div className="filter-chips" role="group" aria-label="Resource type">
      <button type="button" aria-pressed={!type} className={!type ? "selected" : ""} onClick={() => onType("")}>All ({resources.length})</button>
      {types.map(kind => <button key={kind} type="button" aria-pressed={type === kind} className={type === kind ? "selected" : ""} onClick={() => onType(kind)}>{kind}</button>)}
    </div>}
  </div>;
}
