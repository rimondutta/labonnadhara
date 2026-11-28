import connectToDatabase from "@/lib/db";
import Product from "@/models/Product";
import Category from "@/models/Category";
import "@/models/VariationType";
import "@/models/VariationValue";
import { notFound } from "next/navigation";
import ProductDetailsClient from "@/components/product/ProductDetailsClient";
import { getMergedPublishedReviews } from "@/lib/review-helpers";
import { Metadata } from "next";
import { cache } from "react";
import { getOrSetCached } from "@/lib/cache/redis-cache";
import { KEYS } from "@/lib/cache/invalidation";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

const getProductData = cache(async (slug: string) => {
  const sanitizedSlug = typeof slug === 'string' ? slug : String(slug);

  const populateConfig = [
    { path: 'category' },
    { path: 'variationTypes' },
    { path: 'variants.combination.variationType' },
    { path: 'variants.combination.variationValue' }
  ];

  return getOrSetCached<[Record<string, unknown> | null, Array<Record<string, unknown>>]>(
    KEYS.productIsrSlug(sanitizedSlug),
    1800, // 30 min in Redis (invalidated on product update)
    async () => {
      if (!process.env.MONGODB_URI) return [null, []];
      await connectToDatabase();
      const rawProduct = await Product.findOne({ slug: sanitizedSlug, isPublished: true })
        .populate(populateConfig)
        .select('-__v')
        .lean();

      if (!rawProduct) {
        return [null, []];
      }

      // Fetch related products from same category, excluding current product
      const categoryId = (rawProduct as any).category?._id || (rawProduct as any).category;
      const relatedQuery: Record<string, any> = {
        isPublished: true,
        _id: { $ne: (rawProduct as any)._id },
      };
      if (categoryId) {
        relatedQuery.category = categoryId;
      }

      let relatedProducts = await Product.find(relatedQuery)
        .select('title price compareAtPrice slug images category inventory rating reviewCount tags requiresCustomPhoto')
        .limit(8)
        .lean();

      if (!relatedProducts || relatedProducts.length < 4) {
        relatedProducts = await Product.find({
          isPublished: true,
          _id: { $ne: (rawProduct as any)._id },
        })
          .select('title price compareAtPrice slug images category inventory rating reviewCount tags requiresCustomPhoto')
          .limit(8)
          .lean();
      }

      const relatedList = (relatedProducts || []) as unknown as Array<Record<string, unknown>>;

      const prod = rawProduct as Record<string, unknown> & {
        _id: unknown;
        reviews?: Array<{
          _id?: unknown;
          rating: number;
          title?: string;
          text?: string;
          name?: string;
          date?: Date | string;
          status?: string;
        }>;
      };

      const mergedReviews = await getMergedPublishedReviews(prod._id as string, prod.reviews);
      return [{ ...prod, reviews: mergedReviews }, relatedList];
    }
  );
});

/**
 * GENERATE DYNAMIC METADATA (SEO)
 * High performance: Fetches metadata on the server before rendering
 */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const [product] = await getProductData(slug);

  if (!product) return { title: "Product Not Found" };

  return {
    title: `${(product as any).title} - Labonnadhara`,
    description: (product as any).description,
    openGraph: {
      title: (product as any).title,
      description: (product as any).description,
      images: [(product as any).images?.[0]?.url || ""],
    },
  };
}

/**
 * AUTOMATIC SCALING CONFIGURATION (ISR)
 * revalidate: Regenerates the page every 60 seconds (High Freshness + Low Load)
 * dynamicParams: Allows non-pre-rendered products to scale on-demand
 */
export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  try {
    await connectToDatabase();
    // Pre-render the top 100 products for instant scaling during high traffic
    const products = await Product.find({ isPublished: true }).select('slug').limit(100).lean();
    return products.map((p) => ({ slug: (p as any).slug }));
  } catch (error) {
    console.error("Failed to generate static params at build time:", error);
    return [];
  }
}

/**
 * SERVER COMPONENT (Product Page)
 * High performance: Direct DB connection, no client-side fetching waterfall
 */
export default async function ProductDetailPage({ params }: PageProps) {
  const { slug } = await params;

  const [product, relatedProducts] = await getProductData(slug);

  if (!product) {
    notFound();
  }

  // Serialize MongoDB data (lean() gives us POJO, but we still need to handle ObjectIds)
  const serializedProduct = JSON.parse(JSON.stringify(product));
  const serializedRelated = JSON.parse(JSON.stringify(relatedProducts?.filter((p: any) => p.slug !== slug) || []));

  return <ProductDetailsClient product={serializedProduct} relatedProducts={serializedRelated} />;
}
