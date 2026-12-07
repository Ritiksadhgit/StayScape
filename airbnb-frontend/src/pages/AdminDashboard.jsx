import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Building2, Eye, Pencil, Trash2, Users, IndianRupee, X } from "lucide-react";
import Navbar from "../components/Navbar";

function AdminDashboard() {
  const navigate = useNavigate();
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [propertyToDelete, setPropertyToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const fetchProperties = async () => {
      try {
        setLoading(true);
        setError("");
        const response = await fetch("http://localhost:8084/api/properties", {
          credentials: "include",
        });
        if (!response.ok) {
          throw new Error(`Unable to load properties (${response.status})`);
        }

        const data = await response.json();
        if (!Array.isArray(data)) {
          throw new Error("The properties API returned an invalid response.");
        }
        setProperties(data);
      } catch (fetchError) {
        setError(fetchError.message || "Failed to fetch properties.");
      } finally {
        setLoading(false);
      }
    };

    fetchProperties();
  }, []);

  const handleDelete = async () => {
    if (!propertyToDelete) return;

    setDeleting(true);
    try {
      const response = await fetch(`http://localhost:8084/api/properties/${propertyToDelete.id}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Unable to delete this property.");
      }

      setProperties((current) => current.filter((property) => property.id !== propertyToDelete.id));
      setPropertyToDelete(null);
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setDeleting(false);
    }
  };

  const totalCapacity = properties.reduce((total, property) => total + (Number(property.guestCapacity) || 0), 0);
  const averagePrice = properties.length
    ? properties.reduce((total, property) => total + (Number(property.pricePerNight) || 0), 0) / properties.length
    : 0;

  const fallbackImage = "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=300&q=80";

  return (
    <div className="min-h-screen bg-[#f7f7f7]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-7">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#FF385C]">Admin panel</p>
          <h1 className="mt-2 text-3xl font-bold text-gray-900">Property Management</h1>
          <p className="mt-1 text-sm text-gray-500">Review listings, pricing and property details.</p>
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div><p className="text-sm text-gray-500">Total Properties</p><p className="mt-1 text-3xl font-bold text-gray-900">{properties.length}</p></div>
              <div className="rounded-xl bg-rose-50 p-3 text-[#FF385C]"><Building2 size={22} /></div>
            </div>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div><p className="text-sm text-gray-500">Guest Capacity</p><p className="mt-1 text-3xl font-bold text-gray-900">{totalCapacity}</p></div>
              <div className="rounded-xl bg-gray-100 p-3 text-gray-700"><Users size={22} /></div>
            </div>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div><p className="text-sm text-gray-500">Average Nightly Price</p><p className="mt-1 text-3xl font-bold text-gray-900">₹{Math.round(averagePrice).toLocaleString("en-IN")}</p></div>
              <div className="rounded-xl bg-gray-100 p-3 text-gray-700"><IndianRupee size={22} /></div>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  {["Property", "Location", "Nightly price", "Capacity", "Actions"].map((heading) => (
                    <th key={heading} className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr><td colSpan="5" className="px-5 py-12 text-center text-sm text-gray-500">Loading properties...</td></tr>
                ) : properties.length === 0 ? (
                  <tr><td colSpan="5" className="px-5 py-12 text-center text-sm text-gray-500">No properties found.</td></tr>
                ) : properties.map((property) => (
                  <tr key={property.id} className="transition hover:bg-gray-50">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={property.imageUrl || fallbackImage}
                          alt={property.title}
                          onError={(event) => { event.currentTarget.src = fallbackImage; }}
                          className="h-14 w-14 rounded-xl border border-gray-200 object-cover"
                        />
                        <div className="min-w-0">
                          <p className="max-w-52 truncate font-semibold text-gray-900">{property.title}</p>
                          <p className="mt-1 text-xs text-gray-500">ID #{property.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-sm text-gray-700">{property.location}</td>
                    <td className="px-5 py-4 text-sm font-semibold text-gray-900">₹{Number(property.pricePerNight || 0).toLocaleString("en-IN")}</td>
                    <td className="px-5 py-4 text-sm text-gray-700">{property.guestCapacity} guests</td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1">
                        <Link to={`/property/${property.id}`} title="View property" className="rounded-lg p-2 text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"><Eye size={17} /></Link>
                        <button type="button" title="Edit property" onClick={() => navigate(`/add-property?edit=${property.id}`)} className="rounded-lg p-2 text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"><Pencil size={17} /></button>
                        <button type="button" title="Delete property" onClick={() => setPropertyToDelete(property)} className="rounded-lg p-2 text-red-600 transition hover:bg-red-50"><Trash2 size={17} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {propertyToDelete && (
        <div className="fixed inset-0 z-70 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Delete property?</h2>
                <p className="mt-2 text-sm leading-6 text-gray-600">
                  Are you sure you want to delete <span className="font-semibold text-gray-900">“{propertyToDelete.title}”</span>? This action cannot be undone.
                </p>
              </div>
              <button type="button" onClick={() => setPropertyToDelete(null)} className="rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700" aria-label="Close"><X size={18} /></button>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" disabled={deleting} onClick={() => setPropertyToDelete(null)} className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">Cancel</button>
              <button type="button" disabled={deleting} onClick={handleDelete} className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">{deleting ? "Deleting..." : "Delete property"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboard;
