export default function DashboardGreeting({ profile }) {
  const name = [profile.first_name, profile.last_name].map(value => value?.trim()).filter(Boolean).join(" ")
    || profile.representative_name?.trim()
    || "First name Last name";
  const greeting = `Hello, ${name}!`;
  return <p className="mt-1 truncate font-medium" title={greeting}>{greeting}</p>;
}
