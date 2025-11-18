const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Product = require('./models/Product');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/tailwaggers', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  console.log('Connected to MongoDB. Starting seed...');
  seedDatabase();
})
.catch(err => {
  console.error('Failed to connect to MongoDB', err);
  process.exit(1);
});

// Seed admin user
const seedAdminUser = async () => {
  try {
    // Check if admin user already exists
    const existingAdmin = await User.findOne({ email: 'admin@tailwaggers.com' });
    
    if (existingAdmin) {
      console.log('Admin user already exists, skipping...');
      return;
    }
    
    // Create admin user
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('admin123', salt);
    
    const adminUser = new User({
      name: 'Admin User',
      email: 'admin@tailwaggers.com',
      password: hashedPassword,
      role: 'admin'
    });
    
    await adminUser.save();
    console.log('Admin user created successfully');
  } catch (error) {
    console.error('Error creating admin user:', error);
  }
};

// Seed products
const seedProducts = async () => {
  try {
    // Check if products already exist
    const productCount = await Product.countDocuments();
    
    // Force re-seed if we have fewer than 21 products
    if (productCount > 0 && productCount >= 21) {
      console.log(`${productCount} products already exist, skipping...`);
      return;
    } else if (productCount > 0) {
      console.log(`Only ${productCount} products exist, removing them to re-seed with all products...`);
      await Product.deleteMany({});
    }
    
    // All products from the website (21 total including products from shop-by-pet.html)
    const products = [
      // Pet listings (6)
      {
        name: 'Labrador Retriever',
        description: 'Friendly, energetic, and perfect for families. Available in black, yellow, and chocolate, they\'re loyal, love outdoor activities, and are easy to train.',
        price: 1000,
        category: 'Dog',
        stock: 5,
        images: ['images/box3_image.jpg'],
        features: ['Friendly', 'Loyal', 'Good with children', 'Energetic'],
        specifications: {
          weight: '55-80 lbs',
          dimensions: 'Medium to large',
          age: 'Puppy',
          breed: 'Labrador Retriever',
          color: 'Yellow'
        },
        isFeatured: true
      },
      {
        name: 'Golden Retriever',
        description: 'Loyal, intelligent, and gentle. Ideal for active families, they excel in obedience, are great with kids, and love swimming.',
        price: 1200,
        category: 'Dog',
        stock: 3,
        images: ['images/box8_image.jpg'],
        features: ['Intelligent', 'Loyal', 'Good with children', 'Loves water'],
        specifications: {
          weight: '55-75 lbs',
          dimensions: 'Medium to large',
          age: 'Puppy',
          breed: 'Golden Retriever',
          color: 'Golden'
        },
        isFeatured: true
      },
      {
        name: 'Pug Female',
        description: 'Charming, playful, and low-maintenance with a distinctive face. Great for apartments, they\'re affectionate, social, and love cuddling.',
        price: 800,
        category: 'Dog',
        stock: 2,
        images: ['images/box5_image.jpg'],
        features: ['Charming', 'Playful', 'Low-maintenance', 'Affectionate'],
        specifications: {
          weight: '14-18 lbs',
          dimensions: 'Small',
          age: 'Puppy',
          breed: 'Pug',
          color: 'Fawn'
        },
        isFeatured: true
      },
      {
        name: 'Rottweiler Female',
        description: 'Powerful, loyal, and protective. Requires experienced owners, training, and exercise, but they\'re excellent guard dogs and family protectors.',
        price: 1500,
        category: 'Dog',
        stock: 1,
        images: ['images/box2_image.jpg'],
        features: ['Powerful', 'Loyal', 'Protective', 'Intelligent'],
        specifications: {
          weight: '80-135 lbs',
          dimensions: 'Large',
          age: 'Puppy',
          breed: 'Rottweiler',
          color: 'Black with tan markings'
        },
        isFeatured: false
      },
      {
        name: 'Lhasa Apso Female',
        description: 'Elegant, loyal, and independent. Known for their long, flowing coat, they make excellent watchdogs and devoted companions.',
        price: 899.99,
        category: 'Dog',
        stock: 2,
        images: ['images/lhasa-apso.jpg'],
        features: ['Elegant', 'Loyal', 'Independent', 'Good watchdog'],
        specifications: {
          weight: '12-18 lbs',
          dimensions: 'Small',
          age: 'Puppy',
          breed: 'Lhasa Apso',
          color: 'Gold and White'
        },
        isFeatured: false
      },
      {
        name: 'Male Japanese Spitz',
        description: 'Playful, intelligent, and affectionate. Known for their beautiful white coat, they are great family pets and adapt well to apartment living.',
        price: 999.99,
        category: 'Dog',
        stock: 1,
        images: ['images/japanese-spitz.jpg'],
        features: ['Playful', 'Intelligent', 'Affectionate', 'Beautiful coat'],
        specifications: {
          weight: '15-20 lbs',
          dimensions: 'Small to Medium',
          age: 'Puppy',
          breed: 'Japanese Spitz',
          color: 'White'
        },
        isFeatured: false
      },
      
      // Shop by pet products (6)
      {
        name: 'Premium Dog Food',
        description: 'High-quality nutritious dog food made with real ingredients and no artificial additives. Perfect for maintaining your dog\'s health and happiness.',
        price: 39.99,
        category: 'Food',
        stock: 50,
        images: ['images/pet-food.jpg'],
        features: ['Natural ingredients', 'No artificial additives', 'Rich in nutrients', 'Promotes healthy digestion'],
        specifications: {
          weight: '5 kg',
          dimensions: '30x20x10 cm',
          age: 'All ages',
          breed: 'All breeds',
          color: 'N/A'
        },
        isOnSale: true,
        salePrice: 29.99,
        isFeatured: true
      },
      {
        name: 'Interactive Cat Toys',
        description: 'Engaging toys designed to stimulate your cat\'s mind and provide hours of entertainment. Great for preventing boredom and encouraging exercise.',
        price: 24.99,
        category: 'Toys',
        stock: 30,
        images: ['images/cat-toys.jpg'],
        features: ['Stimulates mental activity', 'Durable material', 'Safe for cats', 'Encourages exercise'],
        specifications: {
          weight: '0.3 kg',
          dimensions: '10x10x5 cm',
          age: 'All ages',
          breed: 'All breeds',
          color: 'Multi-color'
        },
        isFeatured: false
      },
      {
        name: 'Comfort Pet Bed',
        description: 'Ultra-soft and cozy pet bed that provides excellent support and comfort for your furry friend. Perfect for pets who love to curl up and nap.',
        price: 49.99,
        category: 'Accessories',
        stock: 20,
        images: ['images/pet-bed.jpg'],
        features: ['Ultra-soft fabric', 'Orthopedic support', 'Machine washable', 'Non-slip bottom'],
        specifications: {
          weight: '2 kg',
          dimensions: '60x50x20 cm',
          age: 'All ages',
          breed: 'Medium to large',
          color: 'Grey'
        },
        isOnSale: true,
        salePrice: 39.99,
        isFeatured: true
      },
      {
        name: 'Stylish Pet Collar',
        description: 'Durable and stylish collar made from high-quality materials. Adjustable size with secure buckle to keep your pet safe and looking great.',
        price: 14.99,
        category: 'Accessories',
        stock: 40,
        images: ['images/pet-collar.jpg'],
        features: ['Durable material', 'Adjustable size', 'Secure buckle', 'Stylish design'],
        specifications: {
          weight: '0.1 kg',
          dimensions: 'Adjustable',
          age: 'All ages',
          breed: 'All breeds',
          color: 'Multiple colors available'
        },
        isFeatured: false
      },
      {
        name: 'Pet Grooming Kit',
        description: 'Complete grooming kit including brushes, combs, nail clippers, and shampoo. Keep your pet looking and feeling their best with regular grooming.',
        price: 34.99,
        category: 'Grooming',
        stock: 25,
        images: ['images/grooming-kit.jpg'],
        features: ['Complete set', 'Professional quality', 'Suitable for all coat types', 'Ergonomic design'],
        specifications: {
          weight: '1 kg',
          dimensions: '25x15x10 cm',
          age: 'All ages',
          breed: 'All breeds',
          color: 'Blue'
        },
        isFeatured: false
      },
      {
        name: 'Premium Bird Food',
        description: 'Nutritionally balanced seed mix for all types of pet birds. Contains a variety of seeds, grains, and dried fruits for a complete diet.',
        price: 19.99,
        category: 'Food',
        stock: 35,
        images: ['images/bird-food.jpg'],
        features: ['Balanced nutrition', 'Variety of seeds', 'No artificial preservatives', 'Supports healthy plumage'],
        specifications: {
          weight: '2 kg',
          dimensions: '20x15x5 cm',
          age: 'All ages',
          breed: 'All bird species',
          color: 'N/A'
        },
        isFeatured: false
      },
      
      // Pet Essence products (9)
      {
        name: 'PetEssence Shampoo',
        description: 'Gentle, pH-balanced shampoo for all pets. Contains natural ingredients that clean thoroughly while being gentle on sensitive skin.',
        price: 12.99,
        category: 'Grooming',
        stock: 45,
        images: ['images/pet-shampoo.jpg'],
        features: ['pH-balanced', 'Natural ingredients', 'Gentle on skin', 'Pleasant scent'],
        specifications: {
          weight: '0.5 kg',
          dimensions: '10x5x15 cm',
          age: 'All ages',
          breed: 'All breeds',
          color: 'Clear'
        },
        isFeatured: false
      },
      {
        name: 'PetEssence Omega Oil',
        description: 'High-quality omega oil supplement to support healthy skin and coat. Easy to add to your pet\'s food for a shiny coat and reduced shedding.',
        price: 19.99,
        category: 'Health',
        stock: 30,
        images: ['images/omega-oil.jpg'],
        features: ['Rich in omega-3', 'Supports skin health', 'Reduces shedding', 'Improves coat shine'],
        specifications: {
          weight: '0.3 kg',
          dimensions: '5x5x12 cm',
          age: 'All ages',
          breed: 'All breeds',
          color: 'Amber'
        },
        isFeatured: true
      },
      {
        name: 'PetEssence Anti-Tick Spray',
        description: 'Natural tick and flea repellent spray that protects your pet without harsh chemicals. Safe for use on dogs and cats over 12 weeks old.',
        price: 15.99,
        category: 'Health',
        stock: 40,
        images: ['images/tick-spray.jpg'],
        features: ['Natural ingredients', 'No harsh chemicals', 'Long-lasting protection', 'Easy to apply'],
        specifications: {
          weight: '0.3 kg',
          dimensions: '5x5x15 cm',
          age: '12 weeks and older',
          breed: 'All breeds',
          color: 'Clear'
        },
        isFeatured: false
      },
      {
        name: 'PetEssence Dental Chews',
        description: 'Tasty dental chews that help reduce plaque and tartar while freshening your pet\'s breath. Supports overall dental health.',
        price: 9.99,
        category: 'Health',
        stock: 60,
        images: ['images/dental-chews.jpg'],
        features: ['Reduces plaque', 'Freshens breath', 'Supports dental health', 'Tasty flavor'],
        specifications: {
          weight: '0.2 kg',
          dimensions: '15x10x5 cm',
          age: 'Adult',
          breed: 'All breeds',
          color: 'Green'
        },
        isFeatured: false
      },
      {
        name: 'PetEssence Calming Drops',
        description: 'Natural calming solution to help reduce anxiety in pets during stressful situations like thunderstorms, fireworks, or travel.',
        price: 24.99,
        category: 'Health',
        stock: 25,
        images: ['images/calming-drops.jpg'],
        features: ['Natural ingredients', 'Reduces anxiety', 'No drowsiness', 'Easy to administer'],
        specifications: {
          weight: '0.1 kg',
          dimensions: '3x3x10 cm',
          age: 'All ages',
          breed: 'All breeds',
          color: 'Clear'
        },
        isFeatured: true
      },
      {
        name: 'PetEssence Coat Shine',
        description: 'Leave-in conditioner spray that detangles, adds shine, and protects your pet\'s coat. Makes grooming easier and reduces static.',
        price: 17.99,
        category: 'Grooming',
        stock: 35,
        images: ['images/coat-shine.jpg'],
        features: ['Detangles', 'Adds shine', 'Reduces static', 'No rinse needed'],
        specifications: {
          weight: '0.3 kg',
          dimensions: '5x5x15 cm',
          age: 'All ages',
          breed: 'All breeds',
          color: 'Clear'
        },
        isFeatured: false
      },
      {
        name: 'PetEssence Hairball Control',
        description: 'Specially formulated paste to help prevent and eliminate hairballs in cats. Contains natural oils and fiber to aid digestion.',
        price: 14.99,
        category: 'Health',
        stock: 40,
        images: ['images/hairball-control.jpg'],
        features: ['Prevents hairballs', 'Aids digestion', 'Natural ingredients', 'Easy to administer'],
        specifications: {
          weight: '0.1 kg',
          dimensions: '3x3x10 cm',
          age: 'All ages',
          breed: 'Cats',
          color: 'Brown'
        },
        isFeatured: false
      },
      {
        name: 'PetEssence Joint Formula',
        description: 'Advanced joint supplement to support mobility and joint health in aging pets. Contains glucosamine, chondroitin, and MSM.',
        price: 29.99,
        category: 'Health',
        stock: 20,
        images: ['images/joint-formula.jpg'],
        features: ['Supports mobility', 'Reduces joint pain', 'Promotes cartilage health', 'Easy to administer'],
        specifications: {
          weight: '0.2 kg',
          dimensions: '5x5x10 cm',
          age: 'Adult and senior',
          breed: 'All breeds',
          color: 'White'
        },
        isFeatured: true
      },
      {
        name: 'PetEssence Breath Freshener',
        description: 'Water additive that freshens your pet\'s breath and helps maintain oral health. Simply add to drinking water daily.',
        price: 8.99,
        category: 'Health',
        stock: 50,
        images: ['images/breath-freshener.jpg'],
        features: ['Freshens breath', 'Supports oral health', 'Easy to use', 'Tasteless'],
        specifications: {
          weight: '0.2 kg',
          dimensions: '5x5x12 cm',
          age: 'All ages',
          breed: 'All breeds',
          color: 'Clear'
        },
        isFeatured: false
      },
      
      // Products from shop-by-pet.html
      {
        name: 'Persian Cat',
        description: 'Elegant long-haired feline with a sweet, gentle temperament. Known for their luxurious coats and calm, docile nature.',
        price: 1500.00,
        category: 'Cat',
        stock: 1,
        images: ['petimage/PersianCat.jpg'],
        features: ['Elegant', 'Long-haired', 'Sweet temperament', 'Calm'],
        specifications: {
          weight: '7-12 lbs',
          dimensions: 'Medium',
          age: 'Young',
          breed: 'Persian',
          color: 'White'
        },
        isFeatured: true
      },
      {
        name: 'Siamese Cat',
        description: 'Vocal and social cats with striking blue eyes and distinctive color points. Known for their intelligence and affectionate nature.',
        price: 1300.00,
        category: 'Cat',
        stock: 1,
        images: ['petimage/SiameseCat.jpg'],
        features: ['Vocal', 'Social', 'Intelligent', 'Affectionate'],
        specifications: {
          weight: '8-10 lbs',
          dimensions: 'Medium',
          age: 'Young',
          breed: 'Siamese',
          color: 'Cream with dark points'
        },
        isFeatured: true
      },
      {
        name: 'Lovebird',
        description: 'Small, colorful parrots known for their strong pair bonds. Playful and affectionate with vibrant plumage in various color mutations.',
        price: 600.00,
        category: 'Bird',
        stock: 4,
        images: ['petimage/Lovebird.avif'],
        features: ['Colorful', 'Playful', 'Affectionate', 'Strong pair bonds'],
        specifications: {
          weight: '50-60g',
          dimensions: 'Small',
          age: 'Young',
          breed: 'Lovebird',
          color: 'Multi-color'
        },
        isFeatured: true
      },
      {
        name: 'Canary Bird',
        description: 'Known for their beautiful singing and bright yellow plumage. Easy to care for and a joy to listen to.',
        price: 450.00,
        category: 'Bird',
        stock: 5,
        images: ['petimage/CanaryBird.avif'],
        features: ['Beautiful singing', 'Bright plumage', 'Easy care', 'Cheerful'],
        specifications: {
          weight: '15-20g',
          dimensions: 'Small',
          age: 'Young',
          breed: 'Canary',
          color: 'Yellow'
        },
        isFeatured: true
      },
      {
        name: 'Angelfish',
        description: 'Graceful freshwater fish with distinctive triangular shape and elegant finnage. Beautiful vertical stripes and peaceful temperament.',
        price: 350.00,
        category: 'Fish',
        stock: 10,
        images: ['petimage/Angelfish.avif'],
        features: ['Graceful', 'Distinctive shape', 'Elegant finnage', 'Peaceful'],
        specifications: {
          weight: 'N/A',
          dimensions: '6 inches',
          age: 'Young',
          breed: 'Angelfish',
          color: 'Silver with black stripes'
        },
        isFeatured: true
      },
      {
        name: 'Guppy Fish',
        description: 'Colorful, hardy freshwater fish perfect for beginners. Males display vibrant colors and patterns with flowing tails.',
        price: 200.00,
        category: 'Fish',
        stock: 20,
        images: ['petimage/GuppyFish.avif'],
        features: ['Colorful', 'Hardy', 'Beginner-friendly', 'Vibrant patterns'],
        specifications: {
          weight: 'N/A',
          dimensions: '2 inches',
          age: 'Young',
          breed: 'Guppy',
          color: 'Multi-color'
        },
        isFeatured: true
      },
      {
        name: 'Pit Bull',
        description: 'Strong, loyal, and intelligent dogs with a playful disposition. With proper training, they\'re gentle and affectionate family companions.',
        price: 950.00,
        category: 'Dog',
        stock: 2,
        images: ['petimage/PitBullDog.jpg'],
        features: ['Strong', 'Loyal', 'Intelligent', 'Playful'],
        specifications: {
          weight: '30-60 lbs',
          dimensions: 'Medium',
          age: 'Young',
          breed: 'Pit Bull',
          color: 'Various'
        },
        isFeatured: true
      },
      {
        name: 'Dalmatian',
        description: 'Distinctive spotted dogs with athletic builds and playful personalities. Intelligent, energetic, and make wonderful running companions.',
        price: 1100.00,
        category: 'Dog',
        stock: 3,
        images: ['petimage/DalmatianDog.jpg'],
        features: ['Spotted coat', 'Athletic', 'Intelligent', 'Energetic'],
        specifications: {
          weight: '45-70 lbs',
          dimensions: 'Medium to large',
          age: 'Young',
          breed: 'Dalmatian',
          color: 'White with black spots'
        },
        isFeatured: true
      },
      {
        name: 'Ragdoll Cat',
        description: 'Large, gentle cats with striking blue eyes and semi-long fur. Known for going limp when held, they\'re affectionate and docile companions.',
        price: 1400.00,
        category: 'Cat',
        stock: 2,
        images: ['petimage/RagdollCat.jpg'],
        features: ['Large', 'Gentle', 'Blue eyes', 'Semi-long fur'],
        specifications: {
          weight: '10-20 lbs',
          dimensions: 'Large',
          age: 'Young',
          breed: 'Ragdoll',
          color: 'Point coloration'
        },
        isFeatured: true
      },
      {
        name: 'Platy Fish',
        description: 'Peaceful, colorful freshwater fish available in various patterns. Hardy, easy to care for, and ideal for community tanks.',
        price: 180.00,
        category: 'Fish',
        stock: 15,
        images: ['petimage/PlatyFish.avif'],
        features: ['Peaceful', 'Colorful', 'Hardy', 'Easy care'],
        specifications: {
          weight: 'N/A',
          dimensions: '2-3 inches',
          age: 'Young',
          breed: 'Platy',
          color: 'Various'
        },
        isFeatured: true
      },
      // Additional product
      {
        name: 'Fish',
        description: 'Colorful tropical fish for your aquarium. Easy to care for and adds vibrant color to any tank.',
        price: 5.00,
        category: 'Fish',
        stock: 10,
        images: ['images/fish.jpg'],
        features: ['Colorful', 'Easy to care for', 'Peaceful', 'Active swimmer'],
        specifications: {
          weight: 'N/A',
          dimensions: 'Small',
          age: 'Young',
          breed: 'Tropical',
          color: 'Multi-color'
        },
        isFeatured: false
      }
    ];
    
    await Product.insertMany(products);
    console.log(`${products.length} products created successfully`);
  } catch (error) {
    console.error('Error creating products:', error);
  }
};

// Run the seed functions
const seedDatabase = async () => {
  try {
    await seedAdminUser();
    await seedProducts();
    
    console.log('Database seeded successfully');
    mongoose.connection.close();
  } catch (error) {
    console.error('Error seeding database:', error);
    mongoose.connection.close();
  }
}; 