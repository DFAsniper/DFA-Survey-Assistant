export function formatSystemEntry(data) {
  return `SYSTEM ENTRY

System Name: ${data.system_name || 'Unknown'}
Star Color: ${data.star_color || data.system_color || 'Unknown'}
Economy Type: ${data.economy_type || 'Unknown'}
Economy Tier: ${data.economy_tier || 'Unknown'}
Conflict Level: ${data.conflict_level || data.conflict || 'Unknown'}
Dominant Lifeform: ${data.dominant_lifeform || 'Unknown'}
Spectral Class: ${data.spectral_class || data.system_code || 'Unknown'}
Number of Planets/Moons: ${data.body_count || 'Unknown'}
System Glyphs: ${data.glyphs || '[Use attached glyph banner]'}
System Coordinates: ${data.coordinates || 'Unknown'}
Screenshot of Galaxy Map View: Attached

Description:
${data.description || data.notes || 'No description provided.'}`;
}

export function formatPlanetEntry(data) {
  return `Planet Name: ${data.planet_name || 'Unknown'}
Discovered By: ${data.discovered_by || 'DFA'}
Planet Type: ${data.planet_type || 'Unknown'}
Galaxy: ${data.galaxy || 'Euclid'}
Planet Glyphs: ${data.glyphs || '[Use attached glyph banner]'}

Resources: ${data.resources || 'Unknown'}
Weather: ${data.weather || 'Unknown'}
Sentinel Level: ${data.sentinel_level || 'Unknown'}
Flora: ${data.flora || 'Unknown'}
Fauna: ${data.fauna || 'Unknown'}

Sky Colour: ${data.sky_colour || 'Unknown'}

Notes:
${data.notes || 'No notes provided.'}`;
}
