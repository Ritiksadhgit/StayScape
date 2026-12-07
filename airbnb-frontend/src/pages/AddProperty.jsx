import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

function AddProperty() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get("edit");

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    location: "",
    pricePerNight: "",
    guestCapacity: "",
    imageUrl: "",
  });
  const [imageFile, setImageFile] = useState(null);

  useEffect(() => {
    if (editId) {
      // Fetch property details for editing
      const fetchPropertyDetails = async () => {
        try {
          const response = await fetch(`http://localhost:8084/api/properties/${editId}`);

          if (!response.ok) {
            throw new Error("Failed to fetch property details");
          }

          const data = await response.json();
          setFormData({
            title: data.title,
            description: data.description,
            location: data.location,
            pricePerNight: String(data.pricePerNight),
            guestCapacity: String(data.guestCapacity),
            imageUrl: data.imageUrl,
          });
        } catch (error) {
          console.error("Error fetching property details:", error);
          alert("Unable to fetch property details. Please try again.");
        }
      };

      fetchPropertyDetails();
    }
  }, [searchParams]);

  useEffect(() => {
    if (!editId) return;

    const fetchProperty = async () => {
      try {
        const response = await fetch(`http://localhost:8084/api/properties/${editId}`, {
          credentials: "include",
        });
        if (!response.ok) throw new Error("Property not found");

        const property = await response.json();
        setFormData({
          title: property.title || "",
          description: property.description || "",
          location: property.location || "",
          pricePerNight: String(property.pricePerNight || ""),
          guestCapacity: String(property.guestCapacity || ""),
          imageUrl: property.imageUrl || "",
        });
      } catch (error) {
        alert(error.message);
      }
    };

    fetchProperty();
  }, [editId]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const form = new FormData();
    form.append("title", formData.title);
    form.append("description", formData.description);
    form.append("location", formData.location);
    form.append("pricePerNight", String(Number(formData.pricePerNight)));
    form.append("guestCapacity", String(Number(formData.guestCapacity)));

    if (imageFile) {
      form.append("imageFile", imageFile);
    } else if (formData.imageUrl) {
      form.append("imageUrl", formData.imageUrl);
    }

    try {
      let response;

      if (editId) {
        response = await fetch(`http://localhost:8084/api/properties/${editId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            title: formData.title,
            description: formData.description,
            location: formData.location,
            pricePerNight: Number(formData.pricePerNight),
            guestCapacity: Number(formData.guestCapacity),
            imageUrl: formData.imageUrl,
          }),
        });
      } else {
        response = await fetch("http://localhost:8084/api/properties", {
          method: "POST",
          credentials: "include",
          body: form,
        });
      }

      if (!response.ok) {
        throw new Error(editId ? "Failed to update property" : "Failed to add property");
      }

      alert(`Property ${editId ? "updated" : "added"} successfully`);
      navigate("/");
    } catch (error) {
      console.error(`Error ${editId ? "updating" : "adding"} property:`, error);
      alert(`Unable to ${editId ? "update" : "add"} property. Please try again.`);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl rounded-3xl bg-white p-8 shadow-[0_20px_60px_rgba(0,0,0,0.08)] ring-1 ring-gray-200">
        <div className="mb-8 text-center">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-[#FF385C]">Host</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-900">List your property</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="title" className="mb-2 block text-sm font-medium text-gray-700">
              Title
            </label>
            <input
              id="title"
              name="title"
              type="text"
              value={formData.title}
              onChange={handleChange}
              placeholder="Modern villa in Goa"
              className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 shadow-sm outline-none transition focus:border-[#FF385C] focus:ring-2 focus:ring-[#FF385C]/20"
              required
            />
          </div>

          <div>
            <label htmlFor="location" className="mb-2 block text-sm font-medium text-gray-700">
              Location
            </label>
            <input
              id="location"
              name="location"
              type="text"
              value={formData.location}
              onChange={handleChange}
              placeholder="Goa, India"
              className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 shadow-sm outline-none transition focus:border-[#FF385C] focus:ring-2 focus:ring-[#FF385C]/20"
              required
            />
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="pricePerNight" className="mb-2 block text-sm font-medium text-gray-700">
                Price per night
              </label>
              <input
                id="pricePerNight"
                name="pricePerNight"
                type="number"
                min="1"
                value={formData.pricePerNight}
                onChange={handleChange}
                placeholder="2500"
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 shadow-sm outline-none transition focus:border-[#FF385C] focus:ring-2 focus:ring-[#FF385C]/20"
                required
              />
            </div>

            <div>
              <label htmlFor="guestCapacity" className="mb-2 block text-sm font-medium text-gray-700">
                Guest capacity
              </label>
              <input
                id="guestCapacity"
                name="guestCapacity"
                type="number"
                min="1"
                value={formData.guestCapacity}
                onChange={handleChange}
                placeholder="4"
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 shadow-sm outline-none transition focus:border-[#FF385C] focus:ring-2 focus:ring-[#FF385C]/20"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="description" className="mb-2 block text-sm font-medium text-gray-700">
              Description
            </label>
            <textarea
              id="description"
              name="description"
              rows="5"
              value={formData.description}
              onChange={handleChange}
              placeholder="Describe your property, amenities, and nearby attractions..."
              className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 shadow-sm outline-none transition focus:border-[#FF385C] focus:ring-2 focus:ring-[#FF385C]/20"
              required
            />
          </div>

          <div>
            <label htmlFor="imageFile" className="mb-2 block text-sm font-medium text-gray-700">
              Upload Photo
            </label>
            <input
              id="imageFile"
              type="file"
              accept="image/*"
              onChange={(e) => setImageFile(e.target.files[0] || null)}
              className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 shadow-sm outline-none transition file:mr-4 file:rounded-full file:border-0 file:bg-[#FF385C] file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-[#e93150] focus:border-[#FF385C] focus:ring-2 focus:ring-[#FF385C]/20"
            />
          </div>

          <div>
            <label htmlFor="imageUrl" className="mb-2 block text-sm font-medium text-gray-700">
              Or paste Image URL (Optional)
            </label>
            <input
              id="imageUrl"
              name="imageUrl"
              type="url"
              value={formData.imageUrl}
              onChange={handleChange}
              placeholder="https://example.com/property.jpg"
              className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 shadow-sm outline-none transition focus:border-[#FF385C] focus:ring-2 focus:ring-[#FF385C]/20"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-[#FF385C] px-4 py-3 text-base font-semibold text-white shadow-md transition hover:bg-[#e93150] focus:outline-none focus:ring-2 focus:ring-[#FF385C]/30"
          >
            Add Property
          </button>
        </form>
      </div>
    </div>
  );
}

export default AddProperty;
