import axios from 'axios';

const API_KEY = '1d6db6170d242f54ef36b4720b190198';

export async function uploadToImgBB(file: File): Promise<string> {
    const formData = new FormData();
    formData.append('key', API_KEY);
    formData.append('image', file);

    try {
        const response = await axios.post('https://api.imgbb.com/1/upload', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });

        if (response.data && response.data.success) {
            return response.data.data.url; // Return the direct link to the uploaded image
        } else {
            throw new Error('Failed to upload image');
        }
    } catch (error) {
        console.error('Error uploading image:', error);
        throw error;
    }
}

export async function uploadToImgBB__oauth(file: string): Promise<string> {
    const formData = new FormData();
    formData.append('key', API_KEY);
    formData.append('image', file);

    try {
        const response = await axios.post('https://api.imgbb.com/1/upload', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });

        if (response.data && response.data.success) {
            return response.data.data.url; // Return the direct link to the uploaded image
        } else {
            throw new Error('Failed to upload image');
        }
    } catch (error) {
        console.error('Error uploading image:', error);
        throw error;
    }
}
