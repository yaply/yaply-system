import Link from 'next/link';

export const CommentFooter = () => {
    return (
        <div className="mt-8 pt-4 border-t border-gray-100">
            <div className="flex items-center justify-between text-sm text-gray-500">
                <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-700">yaply</span>
                </div>
                <div className="flex items-center gap-4">
                    <Link 
                        href="/" 
                        className="hover:text-gray-700 transition-colors"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Home
                    </Link>
                    <Link 
                        href="/terms" 
                        className="hover:text-gray-700 transition-colors"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Terms
                    </Link>
                </div>
            </div>
        </div>
    );
};