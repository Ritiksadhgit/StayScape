package controller;

import entity.Property;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import service.PropertyService;

@RestController
@RequestMapping("/api/properties")
@CrossOrigin(origins = "*") // React se data access allow karne ke liye
public class PropertyController {

    private final PropertyService propertyService;

    public PropertyController(PropertyService propertyService) {
        this.propertyService = propertyService;
    }

    // API to add a new property (UPDATED FOR FILE UPLOAD)
    @PostMapping
    public ResponseEntity<Property> addProperty(
            @ModelAttribute Property property,
            @RequestParam(value = "imageFile", required = false) MultipartFile imageFile) {
        
        try {
            // Agar form ke sath photo upload hui hai
            if (imageFile != null && !imageFile.isEmpty()) {
                String uploadDir = "uploads/";
                Path uploadPath = Paths.get(uploadDir);
                
                if (!Files.exists(uploadPath)) {
                    Files.createDirectories(uploadPath);
                }

                String originalFilename = imageFile.getOriginalFilename();
                String fileExtension = "";
                if (originalFilename != null && originalFilename.contains(".")) {
                    fileExtension = originalFilename.substring(originalFilename.lastIndexOf("."));
                }
                
                String uniqueFileName = UUID.randomUUID().toString() + fileExtension;
                Path filePath = uploadPath.resolve(uniqueFileName);
                
                // Photo ko hard drive pe save karo
                Files.copy(imageFile.getInputStream(), filePath);

                // Property ke andar naya image URL set karo
                property.setImageUrl("http://localhost:8084/uploads/" + uniqueFileName);
            }

            Property savedProperty = propertyService.addProperty(property);
            return ResponseEntity.ok(savedProperty);

        } catch (IOException e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }

    // API to get all properties (For Home Page)
    @GetMapping
    public ResponseEntity<List<Property>> getAllProperties() {
        return ResponseEntity.ok(propertyService.getAllProperties());
    }

    // API to search properties by location (For Navbar Search)
    @GetMapping("/search")
    public ResponseEntity<List<Property>> searchProperties(@RequestParam String location) {
        return ResponseEntity.ok(propertyService.searchProperties(location));
    }
 // API to delete a property by ID (For Admin Panel)
    @org.springframework.web.bind.annotation.DeleteMapping("/{id}")
    public ResponseEntity<String> deleteProperty(@PathVariable Long id) {
        if (propertyService.getPropertyById(id).isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        propertyService.deleteProperty(id);
        return ResponseEntity.ok("Property deleted successfully");
    }

    // API to get a property by ID (For Property Detail Page)
    @org.springframework.web.bind.annotation.GetMapping("/{id}")
    public ResponseEntity<Property> getPropertyById(@org.springframework.web.bind.annotation.PathVariable Long id) {
        return propertyService.getPropertyById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // API to update a property by ID (For Admin Panel)
    @PutMapping("/{id}")
    public ResponseEntity<Property> updateProperty(@PathVariable Long id, @RequestBody Property updates) {
        return propertyService.getPropertyById(id)
                .map(existing -> {
                    existing.setTitle(updates.getTitle());
                    existing.setDescription(updates.getDescription());
                    existing.setLocation(updates.getLocation());
                    existing.setPricePerNight(updates.getPricePerNight());
                    existing.setGuestCapacity(updates.getGuestCapacity());
                    if (updates.getImageUrl() != null) {
                        existing.setImageUrl(updates.getImageUrl());
                    }
                    return ResponseEntity.ok(propertyService.addProperty(existing));
                })
                .orElse(ResponseEntity.notFound().build());
    }
}