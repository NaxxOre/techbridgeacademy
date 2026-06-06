
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { GraduationCap, Menu, X, LogOut, Settings, User, UserCog } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import AuthModal from '@/components/AuthModal';

interface NavbarProps {
  onOpenAuth?: (mode: 'login' | 'signup') => void;
}

const Navbar = ({ onOpenAuth }: NavbarProps) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleAdminPanel = () => {
    navigate('/admin');
  };

  const handleDashboard = () => {
    navigate('/dashboard');
  };

  const handleInstructorPanel = () => {
    navigate('/instructor');
  };

  const openAuthModal = (mode: 'login' | 'signup') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
    if (onOpenAuth) {
      onOpenAuth(mode);
    }
  };

  // Allow navigation to public pages without authentication
  const handleNavClick = (path: string) => {
    navigate(path);
  };

  return (
    <>
      <nav className="bg-background border-b border-border sticky top-0 z-50 shadow-sm">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <div className="flex items-center space-x-3 cursor-pointer" onClick={() => navigate('/')}>
              <img 
                src="/lovable-uploads/591107aa-1f55-4406-a7f3-e5eb53346488.png" 
                alt="Tech Bridge Academy" 
                className="h-12 w-auto"
              />
              <span className="text-xl font-bold text-[#191970] hidden sm:block">Tech Bridge Academy</span>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center space-x-6">
              <button 
                onClick={() => handleNavClick('/courses')}
                className="text-foreground hover:text-[#191970] font-medium transition-colors"
              >
                Courses
              </button>
              <button 
                onClick={() => handleNavClick('/about')}
                className="text-foreground hover:text-[#191970] font-medium transition-colors"
              >
                About
              </button>
              <button 
                onClick={() => handleNavClick('/contact')}
                className="text-foreground hover:text-[#191970] font-medium transition-colors"
              >
                Contact
              </button>
            </div>

            {/* Desktop Auth/User Menu */}
            <div className="hidden md:flex items-center space-x-3">
              {user ? (
                <div className="flex items-center space-x-3">
                  <span className="text-foreground text-sm">Welcome, {user.name}</span>
                  {user.role === 'admin' ? (
                    <Button 
                      onClick={handleAdminPanel}
                      className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl"
                    >
                      <Settings className="w-4 h-4 mr-2" />
                      Admin Panel
                    </Button>
                  ) : user.role === 'instructor' ? (
                    <Button 
                      onClick={handleInstructorPanel}
                      className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl"
                    >
                      <UserCog className="w-4 h-4 mr-2" />
                      Instructor Panel
                    </Button>
                  ) : (
                    <Button 
                      onClick={handleDashboard}
                      className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl"
                    >
                      <User className="w-4 h-4 mr-2" />
                      Dashboard
                    </Button>
                  )}
                  <Button 
                    variant="outline" 
                    onClick={handleLogout}
                    className="border-[#191970] text-[#191970] hover:bg-[#191970] hover:text-white rounded-xl"
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    Logout
                  </Button>
                </div>
              ) : (
                <>
                  <Button 
                    variant="outline" 
                    onClick={() => openAuthModal('login')}
                    className="border-[#191970] text-[#191970] hover:bg-[#191970] hover:text-white rounded-xl"
                  >
                    Sign In
                  </Button>
                  <Button 
                    onClick={() => openAuthModal('signup')}
                    className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl"
                  >
                    Get Started
                  </Button>
                </>
              )}
            </div>

            {/* Mobile Menu Button */}
            <div className="md:hidden flex items-center">
              <button
                className="p-2"
                onClick={() => setIsMenuOpen(!isMenuOpen)}
              >
                {isMenuOpen ? (
                  <X className="w-6 h-6 text-foreground" />
                ) : (
                  <Menu className="w-6 h-6 text-foreground" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile Menu */}
          {isMenuOpen && (
            <div className="md:hidden py-4 border-t border-border">
              <div className="flex flex-col space-y-4">
                <button 
                  onClick={() => handleNavClick('/courses')}
                  className="text-foreground hover:text-[#191970] font-medium text-left"
                >
                  Courses
                </button>
                <button 
                  onClick={() => handleNavClick('/about')}
                  className="text-foreground hover:text-[#191970] font-medium text-left"
                >
                  About
                </button>
                <button 
                  onClick={() => handleNavClick('/contact')}
                  className="text-foreground hover:text-[#191970] font-medium text-left"
                >
                  Contact
                </button>
                
                {user ? (
                  <div className="flex flex-col space-y-2 pt-4">
                    <p className="text-foreground font-medium">Welcome, {user.name}</p>
                    {user.role === 'admin' ? (
                      <Button 
                        onClick={handleAdminPanel}
                        className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl w-full"
                      >
                        <Settings className="w-4 h-4 mr-2" />
                        Admin Panel
                      </Button>
                    ) : user.role === 'instructor' ? (
                      <Button 
                        onClick={handleInstructorPanel}
                        className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl w-full"
                      >
                        <UserCog className="w-4 h-4 mr-2" />
                        Instructor Panel
                      </Button>
                    ) : (
                      <Button 
                        onClick={handleDashboard}
                        className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl w-full"
                      >
                        <User className="w-4 h-4 mr-2" />
                        Dashboard
                      </Button>
                    )}
                    <Button 
                      variant="outline" 
                      onClick={handleLogout}
                      className="border-[#191970] text-[#191970] hover:bg-[#191970] hover:text-white rounded-xl w-full"
                    >
                      <LogOut className="w-4 h-4 mr-2" />
                      Logout
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col space-y-2 pt-4">
                    <Button 
                      variant="outline" 
                      onClick={() => openAuthModal('login')}
                      className="border-[#191970] text-[#191970] hover:bg-[#191970] hover:text-white rounded-xl w-full"
                    >
                      Sign In
                    </Button>
                    <Button 
                      onClick={() => openAuthModal('signup')}
                      className="bg-[#191970] hover:bg-[#2a2a7a] text-white rounded-xl w-full"
                    >
                      Get Started
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </nav>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        mode={authMode}
      />
    </>
  );
};

export default Navbar;
