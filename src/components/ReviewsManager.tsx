
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { Plus, Edit, Trash2, Star, User } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface Review {
  id: string;
  name: string;
  title: string;
  quote: string;
  image: string;
  rating: number;
}

const ReviewsManager = () => {
  const { toast } = useToast();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isEditing, setIsEditing] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    title: '',
    quote: '',
    image: '',
    rating: 5
  });

  // Load reviews from database on component mount
  useEffect(() => {
    loadReviews();
  }, []);

  const loadReviews = async () => {
    try {
      const { data, error } = await supabase
        .from('reviews')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error loading reviews:', error);
        toast({
          title: "Error",
          description: "Failed to load reviews.",
          variant: "destructive"
        });
        return;
      }

      setReviews(data || []);
    } catch (error) {
      console.error('Error loading reviews:', error);
    } finally {
      setLoading(false);
    }
  };

  const isDirectImageUrl = (url: string) => {
    if (!url) return true;
    if (url.startsWith('data:image') || url.startsWith('blob:')) return true;
    const pattern = /\.(png|jpe?g|gif|webp|bmp|svg)(\?.*)?$/i;
    return pattern.test(url) || url.includes('i.ibb.co/');
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name || !formData.title || !formData.quote) {
      toast({
        title: "Error",
        description: "Please fill in all required fields.",
        variant: "destructive"
      });
      return;
    }

    setSubmitting(true);

    try {
      if (formData.image && !isDirectImageUrl(formData.image)) {
        toast({
          title: "Invalid Image URL",
          description: "Please paste a direct image URL (e.g., i.ibb.co/... .jpg) or use an image with .jpg/.png/.webp.",
          variant: "destructive"
        });
        setSubmitting(false);
        return;
      }

      if (isEditing) {
        // Update existing review
        const { error } = await supabase
          .from('reviews')
          .update({
            name: formData.name,
            title: formData.title,
            quote: formData.quote,
            image: formData.image || null,
            rating: formData.rating
          })
          .eq('id', isEditing);

        if (error) {
          console.error('Error updating review:', error);
          toast({
            title: "Error",
            description: "Failed to update review.",
            variant: "destructive"
          });
          return;
        }

        setReviews(reviews.map(review => 
          review.id === isEditing 
            ? { ...formData, id: isEditing }
            : review
        ));
        toast({
          title: "Success",
          description: "Review updated successfully!"
        });
      } else {
        // Add new review
        const { data, error } = await supabase
          .from('reviews')
          .insert({
            name: formData.name,
            title: formData.title,
            quote: formData.quote,
            image: formData.image || null,
            rating: formData.rating
          })
          .select()
          .single();

        if (error) {
          console.error('Error adding review:', error);
          toast({
            title: "Error",
            description: "Failed to add review.",
            variant: "destructive"
          });
          return;
        }

        const newReview: Review = {
          id: data.id,
          name: data.name,
          title: data.title,
          quote: data.quote,
          image: data.image || '',
          rating: data.rating
        };
        setReviews([newReview, ...reviews]);
        toast({
          title: "Success",
          description: "Review added successfully!"
        });
      }

      // Reset form
      setFormData({
        name: '',
        title: '',
        quote: '',
        image: '',
        rating: 5
      });
      setIsEditing(null);
    } catch (error) {
      console.error('Error submitting review:', error);
      toast({
        title: "Error",
        description: "Failed to save review.",
        variant: "destructive"
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (review: Review) => {
    setFormData({
      name: review.name,
      title: review.title,
      quote: review.quote,
      image: review.image,
      rating: review.rating
    });
    setIsEditing(review.id);
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase
        .from('reviews')
        .delete()
        .eq('id', id);

      if (error) {
        console.error('Error deleting review:', error);
        toast({
          title: "Error",
          description: "Failed to delete review.",
          variant: "destructive"
        });
        return;
      }

      setReviews(reviews.filter(review => review.id !== id));
      toast({
        title: "Success",
        description: "Review deleted successfully!"
      });
    } catch (error) {
      console.error('Error deleting review:', error);
    }
  };

  const handleCancel = () => {
    setFormData({
      name: '',
      title: '',
      quote: '',
      image: '',
      rating: 5
    });
    setIsEditing(null);
  };

  return (
    <div className="space-y-6">
      {/* Form Card */}
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-gray-900">
            {isEditing ? 'Edit Review' : 'Add New Review'}
          </CardTitle>
          <CardDescription>
            Manage student testimonials and reviews for the homepage
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Student Name *
                </label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  placeholder="Enter student name"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Job Title *
                </label>
                <Input
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  placeholder="e.g., Web Developer"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Review Quote *
              </label>
              <Textarea
                value={formData.quote}
                onChange={(e) => setFormData({...formData, quote: e.target.value})}
                placeholder="Enter the student's testimonial"
                rows={3}
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Profile Image URL
                </label>
                <Input
                  value={formData.image}
                  onChange={(e) => setFormData({...formData, image: e.target.value})}
                  placeholder="https://i.ibb.co/xxxx/your-image.jpg"
                />
                <p className="text-xs text-gray-500 mt-1">Tip: For imgbb, paste the Direct Link (starts with i.ibb.co and ends with .jpg/.png).</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Rating
                </label>
                <select
                  value={formData.rating}
                  onChange={(e) => setFormData({...formData, rating: parseInt(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#191970]"
                >
                  {[1, 2, 3, 4, 5].map(num => (
                    <option key={num} value={num}>{num} Star{num > 1 ? 's' : ''}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex space-x-4">
              <Button
                type="submit"
                disabled={submitting}
                className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl disabled:opacity-50"
              >
                <Plus className="w-4 h-4 mr-2" />
                {submitting ? 'Saving...' : (isEditing ? 'Update Review' : 'Add Review')}
              </Button>
              {isEditing && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCancel}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Reviews List */}
      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold text-gray-900">
            Existing Reviews ({reviews.length})
          </CardTitle>
          <CardDescription>
            Manage and edit current student testimonials
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-gray-500">Loading reviews...</p>
            </div>
          ) : reviews.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-500">No reviews added yet</p>
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map((review) => (
                <div key={review.id} className="border border-gray-200 rounded-xl p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center mb-2">
                        {review.image ? (
                          <img 
                            src={review.image} 
                            alt={review.name}
                            className="w-10 h-10 rounded-full object-cover mr-3"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center mr-3">
                            <User className="w-5 h-5 text-gray-600" />
                          </div>
                        )}
                        <div>
                          <h4 className="font-semibold text-gray-900">{review.name}</h4>
                          <p className="text-sm text-gray-600">{review.title}</p>
                        </div>
                      </div>
                      <p className="text-gray-700 text-sm italic mb-2">"{review.quote}"</p>
                      <div className="flex items-center">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={`w-4 h-4 ${
                              i < review.rating 
                                ? 'text-yellow-400 fill-current' 
                                : 'text-gray-300'
                            }`}
                          />
                        ))}
                        <span className="ml-2 text-sm text-gray-600">({review.rating})</span>
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleEdit(review)}
                        className="rounded-lg"
                      >
                        <Edit className="w-4 h-4 mr-1" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDelete(review.id)}
                        className="border-red-200 text-red-700 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4 mr-1" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ReviewsManager;
