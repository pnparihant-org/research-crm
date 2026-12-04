export default function NoTabsEnabled() {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-10 text-center">
      <p className="text-base font-semibold text-gray-800">No features are currently available</p>
      <p className="text-sm text-gray-500 mt-1">All sections have been disabled by the administrator. Please contact your Master Admin.</p>
    </div>
  );
}
