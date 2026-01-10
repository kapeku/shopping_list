const { useState, useEffect } = React;


function ProductItem({ product, onMove, currentStatus }) {
    const getOtherStatuses = () => {
        const allStatuses = ['planned', 'purchased', 'absent'];
        return allStatuses.filter(s => s !== currentStatus);
    };

    const getStatusLabel = (status) => {
        const labels = {
            'planned': 'Запланированные',
            'purchased': 'Купленные',
            'absent': 'Отсутствующие'
        };
        return labels[status] || status;
    };

    const getButtonClass = (status) => {
        const classes = {
            'planned': 'btn-planned',
            'purchased': 'btn-purchased',
            'absent': 'btn-absent'
        };
        return classes[status] || '';
    };

    return (
        <div className="product-item">
            <div className="product-name">{product.name}</div>
            <div className="product-actions">
                {getOtherStatuses().map(status => (
                    <button
                        key={status}
                        className={getButtonClass(status)}
                        onClick={() => onMove(product.id, status)}
                    >
                        → {getStatusLabel(status)}
                    </button>
                ))}
            </div>
        </div>
    );
}


function ProductList({ title, products, onMove, status, className }) {
    return (
        <div className={`list-section ${className}`}>
            <h2>{title}</h2>
            {products.length === 0 ? (
                <div className="empty-list">Список пуст</div>
            ) : (
                products.map(product => (
                    <ProductItem
                        key={product.id}
                        product={product}
                        onMove={onMove}
                        currentStatus={status}
                    />
                ))
            )}
        </div>
    );
}


function App() {
    const [planned, setPlanned] = useState([]);
    const [purchased, setPurchased] = useState([]);
    const [absent, setAbsent] = useState([]);
    const [newProductName, setNewProductName] = useState('');
    const [users, setUsers] = useState([]);
    const [currentUser, setCurrentUser] = useState('');
    const [targetUser, setTargetUser] = useState('');
    const [loading, setLoading] = useState(true);

    
    const checkAuth = (response) => {
        if (response.status === 401) {
            window.location.href = '/login';
            return false;
        }
        return true;
    };

    
    const loadProducts = async () => {
        try {
            const response = await fetch('/api/products', {
                credentials: 'include'
            });
            if (!checkAuth(response)) return;
            if (response.ok) {
                const data = await response.json();
                setPlanned(data.planned || []);
                setPurchased(data.purchased || []);
                setAbsent(data.absent || []);
            }
        } catch (error) {
            console.error('Ошибка загрузки продуктов:', error);
        }
    };

    const loadUsers = async () => {
        try {
            const response = await fetch('/api/users', {
                credentials: 'include'
            });
            if (!checkAuth(response)) return;
            if (response.ok) {
                const data = await response.json();
                setUsers(data.users || []);
            }
        } catch (error) {
            console.error('Ошибка загрузки пользователей:', error);
        }
    };

    const loadCurrentUser = async () => {
        try {
            const response = await fetch('/api/current-user', {
                credentials: 'include'
            });
            if (!checkAuth(response)) return;
            if (response.ok) {
                const data = await response.json();
                setCurrentUser(data.username || '');
            }
        } catch (error) {
            console.error('Ошибка загрузки пользователя:', error);
        }
    };

    useEffect(() => {
        const init = async () => {
            setLoading(true);
            try {
                await Promise.all([loadProducts(), loadUsers(), loadCurrentUser()]);
            } catch (error) {
                console.error('Ошибка инициализации:', error);
            } finally {
                setLoading(false);
            }
        };
        init();
    }, []);

  
    const handleAddProduct = async (e) => {
        e.preventDefault();
        if (!newProductName.trim()) return;

        try {
            const response = await fetch('/api/products', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify({ name: newProductName }),
            });

            if (!checkAuth(response)) return;
            if (response.ok) {
                const data = await response.json();
                setPlanned(prev => [...prev, data.product]);
                setNewProductName('');
            } else {
                const error = await response.json();
                alert('Ошибка при добавлении продукта: ' + (error.error || 'Неизвестная ошибка'));
            }
        } catch (error) {
            console.error('Ошибка добавления продукта:', error);
            alert('Ошибка при добавлении продукта');
        }
    };

   
    const handleMoveProduct = async (productId, newStatus) => {
        try {
            const response = await fetch(`/api/products/${productId}/move`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify({ status: newStatus }),
            });

            if (!checkAuth(response)) return;
            if (response.ok) {
                const data = await response.json();
                const updatedProduct = data.product;
                
               
                setPlanned(prev => prev.filter(p => p.id !== productId));
                setPurchased(prev => prev.filter(p => p.id !== productId));
                setAbsent(prev => prev.filter(p => p.id !== productId));
                
              
                if (newStatus === 'planned') {
                    setPlanned(prev => [...prev, updatedProduct]);
                } else if (newStatus === 'purchased') {
                    setPurchased(prev => [...prev, updatedProduct]);
                } else if (newStatus === 'absent') {
                    setAbsent(prev => [...prev, updatedProduct]);
                }
            } else {
                const error = await response.json();
                alert('Ошибка при перемещении продукта: ' + (error.error || 'Неизвестная ошибка'));
            }
        } catch (error) {
            console.error('Ошибка перемещения продукта:', error);
            alert('Ошибка при перемещении продукта');
        }
    };

   
    const handleClearAll = async () => {
        if (!confirm('Вы уверены, что хотите удалить все товары из всех списков?')) {
            return;
        }

        try {
            const response = await fetch('/api/products', {
                method: 'DELETE',
                credentials: 'include'
            });

            if (!checkAuth(response)) return;
            if (response.ok) {
                setPlanned([]);
                setPurchased([]);
                setAbsent([]);
            } else {
                const error = await response.json();
                alert('Ошибка при очистке списков: ' + (error.error || 'Неизвестная ошибка'));
            }
        } catch (error) {
            console.error('Ошибка очистки списков:', error);
            alert('Ошибка при очистке списков');
        }
    };


    const handleTransferList = async (e) => {
        e.preventDefault();
        if (!targetUser) return;

        try {
            const response = await fetch('/api/transfer-list', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify({ targetUser }),
            });

            if (!checkAuth(response)) return;
            if (response.ok) {
                alert('Список успешно передан пользователю ' + targetUser);
                setTargetUser('');
            } else {
                const error = await response.json();
                alert('Ошибка: ' + (error.error || 'Не удалось передать список'));
            }
        } catch (error) {
            console.error('Ошибка передачи списка:', error);
            alert('Ошибка при передаче списка');
        }
    };

    if (loading) {
        return <div className="loading">Загрузка...</div>;
    }

    return (
        <div className="app">
            <div className="user-info">
                <strong>Пользователь: {currentUser}</strong> | 
                <a href="/login"> Выход</a>
            </div>
            
            <h1>Список покупок</h1>
            
            <form onSubmit={handleAddProduct} className="add-form">
                <input
                    type="text"
                    value={newProductName}
                    onChange={(e) => setNewProductName(e.target.value)}
                    placeholder="Название товара"
                    required
                />
                <input type="submit" value="Добавить в запланированные" />
            </form>
            
            <div className="container">
                <ProductList
                    title="Запланированные"
                    products={planned}
                    onMove={handleMoveProduct}
                    status="planned"
                    className="planned"
                />
                <ProductList
                    title="Купленные"
                    products={purchased}
                    onMove={handleMoveProduct}
                    status="purchased"
                    className="purchased"
                />
                <ProductList
                    title="Отсутствующие"
                    products={absent}
                    onMove={handleMoveProduct}
                    status="absent"
                    className="absent"
                />
            </div>
            
            {users.length > 0 && (
                <form onSubmit={handleTransferList} className="transfer-section">
                    <label htmlFor="targetUser">Передать список покупок пользователю:</label>
                    <select
                        id="targetUser"
                        value={targetUser}
                        onChange={(e) => setTargetUser(e.target.value)}
                        required
                    >
                        <option value="">Выберите пользователя</option>
                        {users.map(user => (
                            <option key={user.username} value={user.username}>
                                {user.username}
                            </option>
                        ))}
                    </select>
                    <input type="submit" value="Передать список" />
                </form>
            )}
            
            <div className="clear-section">
                <button onClick={handleClearAll} className="btn-clear">
                    Очистить все списки
                </button>
            </div>
        </div>
    );
}


const styles = `
    .app {
        max-width: 1200px;
        margin: 0 auto;
        padding: 20px;
    }
    .user-info {
        text-align: right;
        margin-bottom: 20px;
    }
    .user-info a {
        color: #666;
        text-decoration: none;
        padding: 5px 10px;
        border: 1px solid #ddd;
        border-radius: 4px;
        margin-left: 10px;
    }
    h1 {
        color: #333;
        text-align: center;
        margin-bottom: 30px;
    }
    .container {
        display: flex;
        gap: 20px;
        margin-bottom: 30px;
    }
    .list-section {
        flex: 1;
        background-color: #ffffff;
        border: 2px solid #ddd;
        border-radius: 8px;
        padding: 20px;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    .list-section h2 {
        margin-top: 0;
        color: #555;
        border-bottom: 2px solid #ddd;
        padding-bottom: 10px;
    }
    .planned h2 {
        color: #4CAF50;
    }
    .purchased h2 {
        color: #2196F3;
    }
    .absent h2 {
        color: #f44336;
    }
    .product-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 10px;
        margin-bottom: 10px;
        background-color: #f9f9f9;
        border-radius: 4px;
        border-left: 4px solid #ddd;
    }
    .planned .product-item {
        border-left-color: #4CAF50;
    }
    .purchased .product-item {
        border-left-color: #2196F3;
    }
    .absent .product-item {
        border-left-color: #f44336;
    }
    .product-name {
        flex: 1;
        font-weight: bold;
    }
    .product-actions {
        display: flex;
        gap: 5px;
        flex-wrap: wrap;
    }
    button {
        padding: 5px 10px;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
        transition: background-color 0.3s;
    }
    .btn-planned {
        background-color: #4CAF50;
        color: white;
    }
    .btn-planned:hover {
        background-color: #45a049;
    }
    .btn-purchased {
        background-color: #2196F3;
        color: white;
    }
    .btn-purchased:hover {
        background-color: #0b7dda;
    }
    .btn-absent {
        background-color: #f44336;
        color: white;
    }
    .btn-absent:hover {
        background-color: #da190b;
    }
    .btn-clear {
        background-color: #ff9800;
        color: white;
        padding: 10px 20px;
        font-size: 14px;
    }
    .btn-clear:hover {
        background-color: #e68900;
    }
    .add-form {
        background-color: #ffffff;
        border: 2px solid #333;
        padding: 20px;
        border-radius: 5px;
        margin-bottom: 20px;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    .add-form input[type="text"] {
        padding: 10px;
        width: 300px;
        border: 1px solid #ddd;
        border-radius: 4px;
        font-size: 14px;
        margin-right: 10px;
    }
    .add-form input[type="submit"] {
        padding: 10px 20px;
        background-color: #4CAF50;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
    }
    .add-form input[type="submit"]:hover {
        background-color: #45a049;
    }
    .transfer-section {
        background-color: #ffffff;
        border: 2px solid #333;
        padding: 20px;
        border-radius: 5px;
        margin-bottom: 20px;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    .transfer-section select {
        padding: 10px;
        border: 1px solid #ddd;
        border-radius: 4px;
        font-size: 14px;
        margin-right: 10px;
        margin-left: 10px;
    }
    .transfer-section input[type="submit"] {
        padding: 10px 20px;
        background-color: #9C27B0;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
    }
    .transfer-section input[type="submit"]:hover {
        background-color: #7b1fa2;
    }
    .clear-section {
        text-align: center;
        margin-top: 20px;
    }
    .empty-list {
        color: #999;
        font-style: italic;
        text-align: center;
        padding: 20px;
    }
    .loading {
        text-align: center;
        padding: 50px;
        font-size: 18px;
    }
`;


const styleSheet = document.createElement("style");
styleSheet.innerText = styles;
document.head.appendChild(styleSheet);


const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
